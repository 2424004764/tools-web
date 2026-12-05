<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

interface Expense {
  id: string
  title: string
  amount: number
  payer: string
  participants: string[]
}

const initialMembers = isEn.value ? ['Alice', 'Bob', 'Charlie', 'Diana'] : ['小明', '小红', '小刚', '小芳']
const members = ref<string[]>([...initialMembers])
const newMemberName = ref('')

const expenses = ref<Expense[]>([
  {
    id: '1',
    title: isEn.value ? 'Group Dinner' : '聚餐火锅',
    amount: 480,
    payer: initialMembers[0],
    participants: [...initialMembers],
  },
  {
    id: '2',
    title: isEn.value ? 'Taxi Fare' : '打车费',
    amount: 90,
    payer: initialMembers[1],
    participants: initialMembers.slice(0, 3),
  },
])

const form = reactive({
  title: '',
  amount: 0,
  payer: initialMembers[0],
  participants: [...initialMembers] as string[],
})

const addMember = () => {
  const name = newMemberName.value.trim()
  if (!name) return
  if (members.value.includes(name)) {
    ElMessage.warning(isEn.value ? 'Member already exists' : '该成员已存在')
    return
  }
  members.value.push(name)
  form.participants.push(name)
  if (!form.payer) form.payer = name
  newMemberName.value = ''
}

const removeMember = (name: string) => {
  if (members.value.length <= 2) {
    ElMessage.warning(isEn.value ? 'At least 2 members are required' : '至少保留 2 位成员')
    return
  }
  members.value = members.value.filter((m) => m !== name)
  form.participants = form.participants.filter((m) => m !== name)
  if (form.payer === name) form.payer = members.value[0]
  expenses.value = expenses.value
    .map((e) => ({
      ...e,
      participants: e.participants.filter((p) => p !== name),
    }))
    .filter((e) => e.payer !== name && e.participants.length > 0)
}

const addExpense = () => {
  if (!form.title.trim()) {
    ElMessage.warning(isEn.value ? 'Please enter an expense title' : '请输入消费项目名称')
    return
  }
  if (!form.amount || form.amount <= 0) {
    ElMessage.warning(isEn.value ? 'Please enter an amount greater than 0' : '请输入大于 0 的金额')
    return
  }
  if (!form.payer || !form.participants.length) {
    ElMessage.warning(isEn.value ? 'Please select a payer and participants' : '请选择付款人与参与分摊成员')
    return
  }
  expenses.value.push({
    id: `${Date.now()}`,
    title: form.title.trim(),
    amount: Number(form.amount),
    payer: form.payer,
    participants: [...form.participants],
  })
  form.title = ''
  form.amount = 0
}

const removeExpense = (id: string) => {
  expenses.value = expenses.value.filter((e) => e.id !== id)
}

const totalAmount = computed(() =>
  expenses.value.reduce((sum, e) => sum + e.amount, 0)
)

// 计算每个人的净余额（>0 应收，<0 应付）
const balances = computed(() => {
  const paid: Record<string, number> = {}
  const owed: Record<string, number> = {}
  members.value.forEach((m) => {
    paid[m] = 0
    owed[m] = 0
  })

  for (const e of expenses.value) {
    if (e.payer in paid) paid[e.payer] += e.amount
    const validParts = e.participants.filter((p) => p in owed)
    if (!validParts.length) continue
    const share = e.amount / validParts.length
    validParts.forEach((p) => {
      owed[p] += share
    })
  }

  return members.value.map((m) => ({
    name: m,
    paid: Number(paid[m].toFixed(2)),
    owed: Number(owed[m].toFixed(2)),
    net: Number((paid[m] - owed[m]).toFixed(2)),
  }))
})

// 最少转账次数贪心结算
const transfers = computed(() => {
  const debtors = balances.value
    .filter((b) => b.net < -0.005)
    .map((b) => ({ name: b.name, amount: -b.net }))
    .sort((a, b) => b.amount - a.amount)

  const creditors = balances.value
    .filter((b) => b.net > 0.005)
    .map((b) => ({ name: b.name, amount: b.net }))
    .sort((a, b) => b.amount - a.amount)

  const result: Array<{ from: string; to: string; amount: number }> = []
  let i = 0
  let j = 0
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount)
    if (pay > 0.005) {
      result.push({
        from: debtors[i].name,
        to: creditors[j].name,
        amount: Number(pay.toFixed(2)),
      })
    }
    debtors[i].amount -= pay
    creditors[j].amount -= pay
    if (debtors[i].amount <= 0.005) i++
    if (creditors[j].amount <= 0.005) j++
  }
  return result
})

const copyBillReport = () => {
  const lines: string[] = isEn.value
    ? [
        `📊 Bill Split Summary (Total ¥${totalAmount.value.toFixed(2)})`,
        '',
        '[Expenses]',
        ...expenses.value.map(
          (e, idx) => `${idx + 1}. ${e.title}: ¥${e.amount.toFixed(2)} (Paid by ${e.payer}, split by ${e.participants.join('/')})`
        ),
        '',
        '[Optimal Settlement]',
        ...(transfers.value.length
          ? transfers.value.map((t) => `👉 ${t.from} pays ${t.to}: ¥${t.amount.toFixed(2)}`)
          : ['🎉 All settled! No transfers needed.']),
      ]
    : [
        `📊 AA 分账结算单（总消费 ¥${totalAmount.value.toFixed(2)}）`,
        '',
        '【消费明细】',
        ...expenses.value.map(
          (e, idx) => `${idx + 1}. ${e.title}：¥${e.amount.toFixed(2)}（${e.payer} 垫付，${e.participants.join('/')} 平摊）`
        ),
        '',
        '【最优转账方案】',
        ...(transfers.value.length
          ? transfers.value.map((t) => `👉 ${t.from} 转给 ${t.to}：¥${t.amount.toFixed(2)}`)
          : ['🎉 账目已平，无需转账！']),
      ]
  copy(lines.join('\n'))
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Bill Splitter' : 'AA 分账结算器'" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-5">
      <!-- 成员管理 -->
      <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Members:' : '参与成员：' }}</span>
          <el-tag
            v-for="m in members"
            :key="m"
            closable
            @close="removeMember(m)"
          >
            {{ m }}
          </el-tag>
          <div class="flex items-center gap-1.5 ml-auto">
            <el-input
              v-model="newMemberName"
              size="small"
              :placeholder="isEn ? 'New member name' : '输入新成员姓名'"
              style="width: 140px"
              @keyup.enter="addMember"
            />
            <el-button size="small" type="primary" @click="addMember">{{ isEn ? 'Add' : '添加' }}</el-button>
          </div>
        </div>
      </div>

      <!-- 记一笔 -->
      <div class="p-4 rounded-xl border border-gray-200 dark:border-slate-700 space-y-3">
        <div class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Add an Expense' : '记一笔账单' }}</div>
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <el-input v-model="form.title" :placeholder="isEn ? 'Item (e.g. Dinner / Tickets)' : '消费项目（如：晚餐/门票）'" />
          <el-input-number v-model="form.amount" :min="0" :precision="2" :step="10" style="width: 100%" :placeholder="isEn ? 'Amount' : '金额'" />
          <el-select v-model="form.payer" :placeholder="isEn ? 'Paid by' : '谁垫付的'">
            <el-option v-for="m in members" :key="m" :label="isEn ? `Paid by ${m}` : `${m} 垫付`" :value="m" />
          </el-select>
          <el-button type="primary" @click="addExpense">{{ isEn ? 'Add Expense' : '添加到账单' }}</el-button>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="text-gray-500">{{ isEn ? 'Split among:' : '分摊人：' }}</span>
          <el-checkbox-group v-model="form.participants" size="small">
            <el-checkbox v-for="m in members" :key="m" :label="m" />
          </el-checkbox-group>
          <el-button link size="small" type="primary" @click="form.participants = [...members]">{{ isEn ? 'Select All' : '全选' }}</el-button>
        </div>
      </div>

      <!-- 账单与结算双栏 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
              {{ isEn ? `Expenses (Total ¥${totalAmount.toFixed(2)})` : `消费明细（合计 ¥${totalAmount.toFixed(2)}）` }}
            </span>
          </div>
          <div v-if="!expenses.length" class="p-6 text-center text-xs text-gray-400 border rounded-xl">
            {{ isEn ? 'No expenses recorded yet' : '暂无账单记录' }}
          </div>
          <div v-else class="space-y-2">
            <div
              v-for="e in expenses"
              :key="e.id"
              class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 flex items-center justify-between gap-2"
            >
              <div>
                <div class="font-medium text-sm text-gray-800 dark:text-gray-100">
                  {{ e.title }}
                  <span class="text-emerald-600 font-mono ml-2">¥{{ e.amount.toFixed(2) }}</span>
                </div>
                <div class="text-xs text-gray-500 mt-0.5">
                  {{ isEn
                    ? `Paid by ${e.payer} · Split by ${e.participants.join(', ')} (¥${(e.amount / e.participants.length).toFixed(2)} each)`
                    : `${e.payer} 垫付 · ${e.participants.join('、')} 平摊（人均 ¥${(e.amount / e.participants.length).toFixed(2)}）` }}
                </div>
              </div>
              <el-button link type="danger" size="small" @click="removeExpense(e.id)">{{ isEn ? 'Delete' : '删除' }}</el-button>
            </div>
          </div>
        </div>

        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Optimal Settlement' : '最优转账方案' }}</span>
            <el-button size="small" type="success" @click="copyBillReport">{{ isEn ? 'Copy Summary' : '复制微信群账单' }}</el-button>
          </div>

          <div class="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
            <div v-if="!transfers.length" class="text-sm text-emerald-700 dark:text-emerald-300">
              {{ isEn ? 'All settled — no transfers needed.' : '账目已结清，无需相互转账。' }}
            </div>
            <div
              v-for="(t, idx) in transfers"
              :key="idx"
              class="flex items-center justify-between text-sm py-1 border-b border-emerald-100 dark:border-emerald-900 last:border-b-0"
            >
              <span>
                <strong>{{ t.from }}</strong> {{ isEn ? '→ pays →' : '→ 转给 →' }} <strong>{{ t.to }}</strong>
              </span>
              <span class="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                ¥{{ t.amount.toFixed(2) }}
              </span>
            </div>
          </div>

          <!-- 个人收支概览 -->
          <div class="overflow-x-auto border border-gray-200 dark:border-slate-700 rounded-xl">
            <table class="w-full text-xs text-left">
              <thead class="bg-gray-50 dark:bg-slate-800">
                <tr>
                  <th class="px-3 py-2">{{ isEn ? 'Member' : '成员' }}</th>
                  <th class="px-3 py-2">{{ isEn ? 'Paid' : '已垫付' }}</th>
                  <th class="px-3 py-2">{{ isEn ? 'Share' : '应分摊' }}</th>
                  <th class="px-3 py-2">{{ isEn ? 'Net' : '净收支' }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="b in balances" :key="b.name" class="border-t border-gray-100 dark:border-slate-800">
                  <td class="px-3 py-2 font-medium">{{ b.name }}</td>
                  <td class="px-3 py-2 font-mono">¥{{ b.paid.toFixed(2) }}</td>
                  <td class="px-3 py-2 font-mono">¥{{ b.owed.toFixed(2) }}</td>
                  <td
                    class="px-3 py-2 font-mono font-semibold"
                    :class="b.net >= 0 ? 'text-emerald-600' : 'text-rose-500'"
                  >
                    {{ b.net >= 0 ? '+' : '' }}{{ b.net.toFixed(2) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'About' : '功能说明'">
      <el-text>
        {{ isEn
          ? 'Ideal for group dinners, trips, team outings, and shared rent. Customize the payer and participants for each expense, automatically calculate the minimum number of transfers to settle up, and copy a formatted summary to share with your group.'
          : '适合朋友聚餐、结伴旅游、公司团建与合租费用分摊。支持自定义每笔消费的垫付人与实际参与分摊成员，自动按最少转账次数计算最终结算方案，并可一键复制账单文本发送到微信群。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
