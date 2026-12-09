// Admin 赠送/扣减用户积分 API
// POST /api/admin/users/:uid/credits
// body: { type: 'grant'|'deduct', amount: number, reason?: string }
//
// type=grant:  余额 += amount, total_earned += amount
// type=deduct: 余额 -= amount, total_spent += amount，余额不足返回 400
//
// 鉴权已在 _middleware.js 完成。
//
// 关键：D1 batch 只在语句 SQL 报错时回滚，"UPDATE 命中 0 行"不报错，
// 不能把条件 UPDATE 放进 batch 指望它失败时回滚。
// 因此 deduct 的条件 UPDATE 单独执行并检查 changes=0（返回 400，不留任何写入），
// 成功后再写流水（balance_after 用同事务子查询取真实余额）。

const corsHeaders = {
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

function json(data, status = 200) {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

function jsonError(message, status = 500) {
  return new Response(JSON.stringify({ success: false, error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

export async function onRequest(context) {
  const { request, env, data } = context
  if (request.method !== 'POST') return jsonError('不支持的请求方法', 405)

  const db = env.DB
  const uid = context.params?.uid
  if (!uid) return jsonError('缺少用户 id', 400)

  const body = await request.json().catch(() => ({}))
  const { type, amount, reason } = body

  // 参数校验
  if (type !== 'grant' && type !== 'deduct') {
    return jsonError('type 必须是 grant 或 deduct', 400)
  }
  if (!Number.isInteger(amount) || amount <= 0 || amount > 1_000_000) {
    return jsonError('amount 必须是 1~1000000 的正整数', 400)
  }

  // 扣费 UPDATE 已落库的标记：后续流水写入失败时需补偿回滚，避免"扣了钱没流水"。
  // 声明在 try 外，catch 里才能读到。
  let deductDone = false
  try {
    // 用户存在性
    const user = await db.prepare('SELECT id FROM user WHERE id = ?').bind(uid).first()
    if (!user) return jsonError('用户不存在', 404)

    // 当前积分（不存在则视为 0）
    const cur = await db
      .prepare('SELECT balance, frozen FROM user_credits WHERE uid = ?')
      .bind(uid)
      .first()
    const currentBalance = cur?.balance || 0
    const availableBalance = Math.max(0, currentBalance - (cur?.frozen || 0))

    let newBalance
    if (type === 'grant') {
      newBalance = currentBalance + amount
    } else {
      if (availableBalance < amount) {
        return jsonError(`可用余额不足：当前可用 ${availableBalance}，需扣减 ${amount}`, 400)
      }
      newBalance = currentBalance - amount
    }

    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    const txId = crypto.randomUUID()
    const operatorUid = data?.adminUid || 'SYSTEM'
    const signedAmount = type === 'grant' ? amount : -amount
    const reasonText = (reason || '').toString().slice(0, 200) || null

    // 准备 batch 语句
    let stmts
    if (type === 'grant') {
      // grant 用增量语义而非预读覆写：INSERT 值即增量，冲突路径 balance = balance + 增量，
      // 消除并发发放互相覆盖丢失更新的竞态。
      // balance_after 用同事务子查询取写入后的真实余额，保证流水与表一致。
      stmts = [
        db
          .prepare(
            `INSERT INTO user_credits (uid, balance, total_earned, total_spent, frozen, created_at, updated_at)
             VALUES (?, ?, ?, 0, 0, ?, ?)
             ON CONFLICT(uid) DO UPDATE SET
               balance = balance + excluded.balance,
               total_earned = total_earned + excluded.total_earned,
               updated_at = excluded.updated_at`,
          )
          .bind(uid, amount, amount, now, now),
        db
          .prepare(
            `INSERT INTO credit_transactions
             (id, uid, type, amount, balance_after, reason, operator_uid, source, created_at)
             VALUES (?, ?, ?, ?, (SELECT balance FROM user_credits WHERE uid = ?), ?, ?, ?, ?)`,
          )
          .bind(txId, uid, 'grant', signedAmount, uid, reasonText, operatorUid, 'admin', now),
      ]
    } else {
      // deduct: 条件 UPDATE 单独执行并检查 changes。放进 batch 的话，0 行更新不报错、
      // batch 照常提交，会留下"钱没扣、流水却记了扣减"的幻影流水。
      const deduct = await db
        .prepare(
          `UPDATE user_credits
           SET balance = balance - ?,
               total_spent = total_spent + ?,
               updated_at = ?
           WHERE uid = ? AND balance - frozen >= ?`,
        )
        .bind(amount, amount, now, uid, amount)
        .run()
      if ((deduct?.meta?.changes ?? deduct?.changes ?? 0) === 0) {
        return jsonError(`扣减失败：余额不足（当前 ${currentBalance}，需扣减 ${amount}）`, 400)
      }
      deductDone = true
      // 流水单独写：balance_after 用子查询取扣减后的真实余额（不依赖预读快照）
      stmts = [
        db
          .prepare(
            `INSERT INTO credit_transactions
             (id, uid, type, amount, balance_after, reason, operator_uid, source, created_at)
             VALUES (?, ?, 'deduct', ?, (SELECT balance FROM user_credits WHERE uid = ?), ?, ?, 'admin', ?)`,
          )
          .bind(txId, uid, signedAmount, uid, reasonText, operatorUid, now),
      ]
    }

    await db.batch(stmts)
    deductDone = false // 流水已落库，无需补偿

    // 并发场景下预读的 newBalance 可能已过期，回读真实余额
    const after = await db
      .prepare('SELECT balance FROM user_credits WHERE uid = ?')
      .bind(uid)
      .first()

    return json({
      txId,
      uid,
      type,
      amount,
      balanceBefore: currentBalance,
      balanceAfter: after?.balance ?? newBalance,
      created_at: now,
    })
  } catch (error) {
    // 扣费已执行但流水写入失败：补偿回滚，避免"扣了钱没流水"
    if (deductDone) {
      try {
        await db
          .prepare(
            `UPDATE user_credits
             SET balance = balance + ?,
                 total_spent = MAX(0, total_spent - ?),
                 updated_at = ?
             WHERE uid = ?`,
          )
          .bind(amount, amount, new Date().toISOString().slice(0, 19).replace('T', ' '), uid)
          .run()
        console.error('admin/credits deduct rolled back (tx insert failed):', error?.message || error)
      } catch (e2) {
        console.error('admin/credits compensate error:', e2)
      }
    }
    console.error('admin/credits error:', error)
    return jsonError(error.message || '服务器错误', 500)
  }
}