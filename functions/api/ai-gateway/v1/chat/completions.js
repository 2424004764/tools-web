// 统一 AI 网关 - OpenAI 原生兼容入口
// POST /api/ai-gateway/v1/chat/completions
//
// 任何 OpenAI SDK / 兼容客户端把 baseURL 指到本站即可用：
//   baseURL: https://<site>/api/ai-gateway/v1
//   apiKey:  站内登录 JWT（Bearer）；后续接入服务间 X-Gateway-Key
//   model:   调度组 group_key（推荐，自动容灾）或 gateway_models.id（数字串直连）
//
// 响应完全对齐 OpenAI：
//   非流式 chat.completion；流式 chat.completion.chunk + data: [DONE]
//   上游 anthropic / gemini 的流事件已在网关内转换为 OpenAI chunk 格式

import { runGatewayChat, logGatewayCall, settleGatewayUsageCredits, refundGatewayCredits, instrumentedEvents, sanitizeJsonForLog, extractGatewayUid } from '../../../_lib/gateway/index.js'

const corsHeaders = {
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

function openaiError(message, status, type = 'invalid_request_error') {
  return json({ error: { message, type, code: status } }, status)
}

export async function onRequest(context) {
  const { request, env } = context
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (request.method !== 'POST') return openaiError('Method not allowed', 405)

  const t0 = Date.now()

  // 鉴权：站内登录 JWT 或 OAuth access_token（scope 含 ai），apiKey 字段传其一
  const auth = await extractGatewayUid(request, env, env.DB)
  if (!auth.uid) {
    const status = auth.error === 'insufficient_scope' ? 403 : auth.error === 'server_error' ? 500 : 401
    const type =
      auth.error === 'insufficient_scope'
        ? 'insufficient_scope'
        : auth.error === 'server_error'
          ? 'server_error'
          : 'authentication_error'
    return openaiError(auth.message, status, type)
  }
  const uid = auth.uid

  let body
  try {
    body = await request.json()
  } catch {
    return openaiError('无效的 JSON 请求体', 400)
  }

  const appHeader = (request.headers.get('X-Gateway-App') || body.app || '').toString().trim().toLowerCase()
  const sceneHeader = (request.headers.get('X-Gateway-Scene') || body.scene || '').toString().trim().toLowerCase()
  const modelField =
    typeof body.model === 'string' && body.model.trim()
      ? body.model.trim()
      : appHeader && sceneHeader
        ? `${appHeader}:${sceneHeader}`
        : ''
  if (!modelField) return openaiError('model 必填（调度组 group_key / app:scene，或传 X-Gateway-App + X-Gateway-Scene）', 400)

  const db = env.DB

  // model 解析：优先按 group_key；其次按 app_key + scene_key；再按 gateway_models.id（数字串）
  let groupKey
  let modelId
  try {
    const group = await db
      .prepare('SELECT group_key FROM gateway_groups WHERE group_key = ? AND status = 1')
      .bind(modelField)
      .first()
    if (group) {
      groupKey = group.group_key
    } else if (appHeader && sceneHeader) {
      const byAppScene = await db
        .prepare('SELECT group_key FROM gateway_groups WHERE app_key = ? AND scene_key = ? AND status = 1')
        .bind(appHeader, sceneHeader)
        .first()
      if (byAppScene) groupKey = byAppScene.group_key
    } else if (/^\d+$/.test(modelField)) {
      modelId = Number(modelField)
    }
  } catch {
    /* 查询异常走 404 分支 */
  }
  if (!groupKey && !modelId) {
    return openaiError(`model 不存在: ${modelField}（需为启用的调度组 group_key，或 gateway_models.id 数字串）`, 404, 'invalid_request_error')
  }

  const stream = body.stream === true
  const canonicalPayload = {
    messages: body.messages,
    max_tokens: body.max_tokens,
    temperature: body.temperature,
    top_p: body.top_p,
    stop: body.stop,
    tools: body.tools,
    tool_choice: body.tool_choice,
    parallel_tool_calls: body.parallel_tool_calls,
    response_format: body.response_format,
  }
  try {
  const outcome = await runGatewayChat(db, {
    uid,
    groupKey,
    modelId,
    payload: canonicalPayload,
    stream,
    totalTimeoutMs: 120000,
    externalSignal: request.signal,
  })

  // ============ 调用明细埋点（与 /api/ai-gateway 同构） ============
  const fireAndForget = (p) => {
    try {
      if (typeof context.waitUntil === 'function') context.waitUntil(p)
    } catch {
      /* 非 CF 运行时（单测）忽略 */
    }
  }
  const groupLabel = groupKey || `model:${modelId}`
  const requestLogBody = () => sanitizeJsonForLog({ source: 'openai-compat', model: modelField, payload: canonicalPayload })
  const attemptsDetailOf = (oc) =>
    JSON.stringify(
      (oc.attempts || []).map((a) => ({
        provider: a.provider,
        model_id: a.model_id,
        status: a.status,
        durationMs: a.durationMs,
        ...(a.error ? { error: a.error } : {}),
      })),
    )
  const lastHit = outcome.attempts?.[outcome.attempts.length - 1] || {}
  const logFinal = (extra = {}) => {
    fireAndForget(
      logGatewayCall(db, {
        uid,
        capability: stream ? 'chat_stream' : 'chat',
        groupKey: groupLabel,
        providerSlug: outcome.used?.providerSlug || lastHit.provider || '',
        modelId: outcome.used?.modelId || lastHit.model_id || '',
        ok: !!outcome.ok,
        httpStatus: outcome.status || 0,
        durationMs: Date.now() - t0,
        attempts: outcome.attempts?.length || 1,
        error: outcome.ok ? '' : outcome.error,
        requestBody: requestLogBody(),
        attemptsDetail: attemptsDetailOf(outcome),
        cost: outcome.ok && outcome.used?.billingMode === 'per_call' ? Number(outcome.used.pricePerCall || 0) : 0,
        ...(outcome.ok && !stream ? { ttftMs: Date.now() - t0 } : {}),
        ...extra,
      }),
    )
  }

  if (!outcome.ok) {
    logFinal()
    const type =
      outcome.reason === 'insufficient_credits'
        ? 'insufficient_credits'
        : outcome.reason === 'bad-request'
          ? 'invalid_request_error'
          : 'api_error'
    return openaiError(outcome.error || '网关调用失败', outcome.status || 502, type)
  }

  const completionId = `chatcmpl-gw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const created = Math.floor(Date.now() / 1000)

  // ---------- 非流式 ----------
  if (!stream) {
    const usage = outcome.result.usage || {}
    const settled = await settleGatewayUsageCredits(db, {
      uid,
      group: outcome.group,
      entry: outcome.used,
      fallbackLabel: groupLabel,
      usage,
      chargedPerCall: outcome.chargedPerCall,
    })
    logFinal({
      responseBody: sanitizeJsonForLog({ content: outcome.result.content }),
      inputTokens: usage.input_tokens || 0,
      outputTokens: usage.output_tokens || 0,
      cachedTokens: usage.cached_tokens || 0,
      cost: settled.costCredits,
      finishReason: outcome.result.finish_reason || '',
    })
    return json({
      id: completionId,
      object: 'chat.completion',
      created,
      model: modelField,
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: outcome.result.content || (outcome.result.tool_calls?.length ? null : ''),
            ...(outcome.result.tool_calls?.length ? { tool_calls: outcome.result.tool_calls } : {}),
          },
          finish_reason: outcome.result.finish_reason || (outcome.result.tool_calls?.length ? 'tool_calls' : 'stop'),
        },
      ],
      ...(usage
        ? {
            usage: {
              prompt_tokens: usage.input_tokens || 0,
              completion_tokens: usage.output_tokens || 0,
              total_tokens: (usage.input_tokens || 0) + (usage.output_tokens || 0),
            },
          }
        : {}),
    })
  }

  // ---------- 流式：canonical 事件 → OpenAI chunk ----------
  const encoder = new TextEncoder()
  const chunk = (delta, finishReason = null) =>
    `data: ${JSON.stringify({
      id: completionId,
      object: 'chat.completion.chunk',
      created,
      model: modelField,
      choices: [{ index: 0, delta, finish_reason: finishReason }],
    })}\n\n`

  // 流式明细：首字/全文/token 统计，流结束后经 waitUntil 落库并结算积分
  const wrappedEvents = instrumentedEvents(outcome.result.events, t0, (stats) => {
    fireAndForget(
      (async () => {
        const hasOutput = !!(stats.text || stats.reasoning || stats.toolCalls?.length)
        const noOutputOnError = !!stats.streamError && !hasOutput
        let costCredits = 0
        if (noOutputOnError && outcome.chargedPerCall > 0) {
          await refundGatewayCredits(
            db,
            uid,
            outcome.chargedPerCall,
            `AI网关流式中断退款: ${outcome.used.modelId}`,
            outcome.deductTxId || null,
          )
        } else if (!stats.streamError || hasOutput) {
          const settled = await settleGatewayUsageCredits(db, {
            uid,
            group: outcome.group,
            entry: outcome.used,
            fallbackLabel: groupLabel,
            usage: stats.usage,
            chargedPerCall: outcome.chargedPerCall,
          })
          costCredits = settled.costCredits
        }
        await logGatewayCall(db, {
          uid,
          capability: 'chat_stream',
          groupKey: groupLabel,
          providerSlug: outcome.used.providerSlug,
          modelId: outcome.used.modelId,
          ok: !stats.streamError,
          httpStatus: 200,
          durationMs: Date.now() - t0,
          attempts: outcome.attempts.length,
          error: stats.streamError,
          requestBody: requestLogBody(),
          responseBody: sanitizeJsonForLog({
            content: stats.text,
            ...(stats.reasoning ? { reasoning: stats.reasoning } : {}),
            ...(stats.toolCalls?.length ? { tool_calls: stats.toolCalls } : {}),
          }),
          ttftMs: stats.ttftMs,
          inputTokens: stats.usage?.input_tokens || 0,
          outputTokens: stats.usage?.output_tokens || 0,
          cachedTokens: stats.usage?.cached_tokens || 0,
          finishReason: stats.finishReason || (stats.streamError ? 'error' : 'stop'),
          attemptsDetail: attemptsDetailOf(outcome),
          cost: costCredits,
        })
      })(),
    )
  })

  const iterator = wrappedEvents[Symbol.asyncIterator]()
  const streamOut = new ReadableStream({
    async start(controller) {
      let finished = false
      try {
        controller.enqueue(encoder.encode(chunk({ role: 'assistant', content: '' })))
        while (true) {
          const { done, value: ev } = await iterator.next()
          if (done) break
          if (ev.error) {
            // 已提交后的上游中断：不换厂商重放，正常收尾（内容已部分送达）
            break
          }
          if (ev.delta) controller.enqueue(encoder.encode(chunk({ content: ev.delta })))
          if (ev.reasoning) controller.enqueue(encoder.encode(chunk({ reasoning_content: ev.reasoning })))
          if (ev.tool_calls) controller.enqueue(encoder.encode(chunk({ tool_calls: ev.tool_calls })))
          if (ev.usage) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  id: completionId,
                  object: 'chat.completion.chunk',
                  created,
                  model: modelField,
                  choices: [],
                  usage: {
                    prompt_tokens: ev.usage.input_tokens || 0,
                    completion_tokens: ev.usage.output_tokens || 0,
                    total_tokens: (ev.usage.input_tokens || 0) + (ev.usage.output_tokens || 0),
                  },
                })}\n\n`,
              ),
            )
          }
          if (ev.finish) {
            controller.enqueue(encoder.encode(chunk({}, ev.finish)))
            finished = true
          }
        }
        if (!finished) controller.enqueue(encoder.encode(chunk({}, 'stop')))
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
        controller.close()
      } catch {
        try {
          controller.enqueue(encoder.encode('data: [DONE]\n\n'))
          controller.close()
        } catch {
          /* 客户端已断开 */
        }
      } finally {
        try {
          await iterator.return?.()
        } catch {
          /* ignore */
        }
      }
    },
    async cancel() {
      try {
        await iterator.return?.()
      } catch {
        /* ignore */
      }
    },
  })

  return new Response(streamOut, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      ...corsHeaders,
      'X-Gateway-Provider': outcome.used?.providerSlug || '',
      'X-Gateway-Model': outcome.used?.modelId || '',
    },
  })
  } catch (error) {
    console.error('[ai-gateway/v1/chat/completions] error:', error)
    return openaiError('调用失败，请稍后重试', 500, 'server_error')
  }
}
