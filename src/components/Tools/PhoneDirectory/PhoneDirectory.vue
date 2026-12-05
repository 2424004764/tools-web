<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, CopyDocument, Phone } from '@element-plus/icons-vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const title = computed(() => (isEn.value ? 'Phone Directory' : '号码一览'))

// 电话号码数据
const phoneData = computed(() => [
  {
    category: isEn.value ? 'Emergency Rescue' : '紧急救援',
    items: [
      { name: isEn.value ? 'Police' : '报警电话', number: '110', desc: isEn.value ? 'Criminal, public security & traffic incidents' : '刑事、治安案件及交通肇事' },
      { name: isEn.value ? 'Fire Department' : '火警电话', number: '119', desc: isEn.value ? 'Fire & emergency rescue' : '火灾、抢险救援' },
      { name: isEn.value ? 'Medical Emergency' : '医疗急救', number: '120', desc: isEn.value ? 'Medical emergency & ambulance' : '医疗急救、救护车' },
      { name: isEn.value ? 'Traffic Accident' : '交通事故', number: '122', desc: isEn.value ? 'Traffic accident reporting' : '交通事故报警' },
      { name: isEn.value ? 'Forest Fire' : '森林火警', number: '12119', desc: isEn.value ? 'Forest fire reporting' : '森林火灾报警' },
    ]
  },
  {
    category: isEn.value ? 'Government Services' : '政府服务',
    items: [
      { name: isEn.value ? 'Mayor Hotline' : '市长热线', number: '12345', desc: isEn.value ? 'Government service hotline' : '政府服务热线' },
      { name: isEn.value ? 'Consumer Complaints' : '消费者投诉', number: '12315', desc: isEn.value ? 'Consumer rights protection' : '消费者权益保护' },
      { name: isEn.value ? 'Environmental Reporting' : '环保举报', number: '12369', desc: isEn.value ? 'Environmental pollution reporting' : '环境污染举报' },
      { name: isEn.value ? 'Tax Service' : '税务服务', number: '12366', desc: isEn.value ? 'Tax consultation & reporting' : '税务咨询举报' },
      { name: isEn.value ? 'Social Security' : '社保服务', number: '12333', desc: isEn.value ? 'Human resources & social security' : '人力资源和社会保障' },
      { name: isEn.value ? 'Housing Provident Fund' : '住房公积金', number: '12329', desc: isEn.value ? 'Housing provident fund service' : '住房公积金服务' },
      { name: isEn.value ? 'Quality Supervision' : '质量监督', number: '12365', desc: isEn.value ? 'Quality & technical supervision' : '质量技术监督' },
      { name: isEn.value ? 'Price Complaints' : '价格举报', number: '12358', desc: isEn.value ? 'Illegal pricing reporting' : '价格违法行为举报' },
    ]
  },
  {
    category: isEn.value ? 'Public Utilities' : '公共服务',
    items: [
      { name: isEn.value ? 'Weather Forecast' : '天气预报', number: '12121', desc: isEn.value ? 'Weather forecast inquiry' : '天气预报查询' },
      { name: isEn.value ? 'Power Supply' : '供电服务', number: '95598', desc: isEn.value ? 'State Grid customer service' : '国家电网客服' },
      { name: isEn.value ? 'Water Supply' : '供水服务', number: '12319', desc: isEn.value ? 'Urban management service' : '城市管理服务' },
      { name: isEn.value ? 'Gas Service' : '燃气服务', number: '12319', desc: isEn.value ? 'Gas service hotline' : '燃气服务热线' },
      { name: isEn.value ? 'Postal Service' : '邮政服务', number: '11183', desc: isEn.value ? 'China Post customer service' : '中国邮政客服' },
      { name: isEn.value ? 'Express Inquiry' : '快递查询', number: '11183', desc: isEn.value ? 'Express logistics inquiry' : '快递物流查询' },
    ]
  },
  {
    category: isEn.value ? 'Financial Services' : '金融服务',
    items: [
      { name: isEn.value ? 'ICBC' : '工商银行', number: '95588', desc: isEn.value ? 'Industrial and Commercial Bank of China' : '中国工商银行客服' },
      { name: isEn.value ? 'CCB' : '建设银行', number: '95533', desc: isEn.value ? 'China Construction Bank' : '中国建设银行客服' },
      { name: isEn.value ? 'ABC' : '农业银行', number: '95599', desc: isEn.value ? 'Agricultural Bank of China' : '中国农业银行客服' },
      { name: isEn.value ? 'BOC' : '中国银行', number: '95566', desc: isEn.value ? 'Bank of China' : '中国银行客服' },
      { name: isEn.value ? 'BoCom' : '交通银行', number: '95559', desc: isEn.value ? 'Bank of Communications' : '交通银行客服' },
      { name: isEn.value ? 'CMB' : '招商银行', number: '95555', desc: isEn.value ? 'China Merchants Bank' : '招商银行客服' },
      { name: isEn.value ? 'CMBC' : '民生银行', number: '95568', desc: isEn.value ? 'China Minsheng Bank' : '民生银行客服' },
      { name: isEn.value ? 'CITIC Bank' : '中信银行', number: '95558', desc: isEn.value ? 'China CITIC Bank' : '中信银行客服' },
    ]
  },
  {
    category: isEn.value ? 'Telecom Services' : '通信服务',
    items: [
      { name: isEn.value ? 'China Mobile' : '中国移动', number: '10086', desc: isEn.value ? 'China Mobile customer service' : '中国移动客服' },
      { name: isEn.value ? 'China Unicom' : '中国联通', number: '10010', desc: isEn.value ? 'China Unicom customer service' : '中国联通客服' },
      { name: isEn.value ? 'China Telecom' : '中国电信', number: '10000', desc: isEn.value ? 'China Telecom customer service' : '中国电信客服' },
      { name: isEn.value ? 'China Broadnet' : '中国广电', number: '10099', desc: isEn.value ? 'China Broadnet customer service' : '中国广电客服' },
    ]
  },
  {
    category: isEn.value ? 'Transportation' : '交通运输',
    items: [
      { name: isEn.value ? 'Railway Service' : '铁路客服', number: '12306', desc: isEn.value ? 'China Railway customer service' : '中国铁路客服' },
      { name: isEn.value ? 'Civil Aviation' : '民航客服', number: '12326', desc: isEn.value ? 'Civil aviation service supervision' : '民航服务质量监督' },
      { name: isEn.value ? 'Highway Rescue' : '高速公路', number: '12122', desc: isEn.value ? 'Highway emergency rescue' : '高速公路救援' },
      { name: isEn.value ? 'Taxi Complaints' : '出租车投诉', number: '12328', desc: isEn.value ? 'Transportation service supervision' : '交通运输服务监督' },
    ]
  },
  {
    category: isEn.value ? 'Education Services' : '教育服务',
    items: [
      { name: isEn.value ? 'Ministry of Education' : '教育部', number: '12391', desc: isEn.value ? 'Ministry of Education hotline' : '教育部服务热线' },
      { name: isEn.value ? 'Gaokao Consultation' : '高考咨询', number: '12391', desc: isEn.value ? 'College entrance exam policy inquiry' : '高考政策咨询' },
      { name: isEn.value ? 'Degree Verification' : '学历查询', number: '12391', desc: isEn.value ? 'Academic degree verification' : '学历学位查询' },
    ]
  },
  {
    category: isEn.value ? 'Other Services' : '其他服务',
    items: [
      { name: isEn.value ? 'Red Cross' : '红十字会', number: '999', desc: isEn.value ? 'Red Cross Society of China' : '中国红十字会' },
      { name: isEn.value ? 'Earthquake Info' : '地震咨询', number: '12322', desc: isEn.value ? 'Earthquake information inquiry' : '地震信息咨询' },
      { name: isEn.value ? 'Meteorology Service' : '气象服务', number: '12121', desc: isEn.value ? 'Meteorological information inquiry' : '气象信息查询' },
      { name: isEn.value ? 'Tourism Complaints' : '旅游投诉', number: '12301', desc: isEn.value ? 'National tourism service hotline' : '国家旅游服务热线' },
    ]
  }
])

// 搜索关键词
const searchKeyword = ref('')

// 过滤后的数据
const filteredData = computed(() => {
  if (!searchKeyword.value) return phoneData.value
  const kw = searchKeyword.value.toLowerCase()
  return phoneData.value.map(category => ({
    ...category,
    items: category.items.filter(item => 
      item.name.toLowerCase().includes(kw) || 
      item.number.toLowerCase().includes(kw) ||
      item.desc.toLowerCase().includes(kw)
    )
  })).filter(category => category.items.length > 0)
})

// 复制电话号码
const copyPhone = async (phone: string) => {
  await copy(phone)
}

// 拨打电话（移动端）
const callPhone = (phone: string) => {
  if (navigator.userAgent.match(/Mobile|Android|iPhone|iPad/)) {
    window.location.href = `tel:${phone}`
  } else {
    ElMessage.info(isEn.value ? 'Please use the dial feature on a mobile device' : '请在移动设备上使用拨号功能')
  }
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white phone-directory-page">
      <!-- 搜索框 -->
      <div class="mb-6">
        <el-input
          v-model="searchKeyword"
          :placeholder="isEn ? 'Search organization, phone number, or description...' : '搜索机构名称、电话号码或描述...'"
          clearable
          size="large"
          class="search-input"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
      </div>

      <!-- 电话号码列表 -->
      <div class="phone-directory">
        <div 
          v-for="category in filteredData" 
          :key="category.category"
          class="category-section mb-8"
        >
          <h3 class="category-title">{{ category.category }}</h3>
          <div class="phone-grid">
            <div 
              v-for="item in category.items" 
              :key="`${item.name}-${item.number}`"
              class="phone-card"
            >
              <div class="phone-info">
                <div class="phone-name">{{ item.name }}</div>
                <div class="phone-desc">{{ item.desc }}</div>
              </div>
              <div class="phone-actions">
                <div class="phone-number">{{ item.number }}</div>
                <div class="action-buttons">
                  <el-button 
                    type="primary" 
                    size="small" 
                    @click="copyPhone(item.number)"
                    class="action-btn"
                  >
                    <el-icon><CopyDocument /></el-icon>
                    {{ isEn ? 'Copy' : '复制' }}
                  </el-button>
                  <el-button 
                    type="success" 
                    size="small" 
                    @click="callPhone(item.number)"
                    class="action-btn"
                  >
                    <el-icon><Phone /></el-icon>
                    {{ isEn ? 'Call' : '拨打' }}
                  </el-button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 无搜索结果 -->
        <div v-if="filteredData.length === 0" class="no-results">
          <el-empty :description="isEn ? 'No matching phone numbers found' : '未找到相关电话号码'" />
        </div>
      </div>
    </div>

    <!-- 描述 -->
    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn
          ? 'Provides quick lookup for common national, public utility, and emergency rescue phone numbers in China. Supports searching, copying numbers, and direct dialing on mobile devices across government, finance, telecom, transport, education, and other categories.'
          : '提供各种国家机构、公共服务、紧急救援等常用电话号码查询服务。支持搜索、复制电话号码，在移动设备上可直接拨打。包含政府服务、金融服务、通信服务、交通运输、教育服务等多个分类。' }}
      </el-text> 
    </ToolDetail>

    <ToolDetail :title="isEn ? 'Usage' : '使用说明'">
      <el-text v-if="isEn">
        1. Use the search box to quickly find specific organizations or phone numbers<br/>
        2. Click “Copy” to copy the phone number to your clipboard<br/>
        3. Click “Call” on a mobile device to dial directly<br/>
        4. Numbers are organized by category for quick lookup
      </el-text>
      <el-text v-else>
        1. 使用搜索框可以快速查找特定的机构或电话号码<br/>
        2. 点击"复制"按钮可以将电话号码复制到剪贴板<br/>
        3. 在移动设备上点击"拨打"按钮可以直接拨打电话<br/>
        4. 电话号码按分类整理，便于快速查找
      </el-text> 
    </ToolDetail>
  </div>
</template>

<style scoped>
.search-input {
  max-width: 500px;
}

.phone-directory {
  /* 移除滚动条相关样式 */
}

.category-section {
  margin-bottom: 2rem;
}

.category-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 2px solid #e5e7eb;
}

.phone-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1rem;
}

.phone-card {
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 0.75rem;
  padding: 1rem;
  transition: all 0.2s ease;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.phone-card:hover {
  background: #f3f4f6;
  border-color: #3b82f6;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  transform: translateY(-1px);
}

.phone-info {
  margin-bottom: 0.75rem;
}

.phone-name {
  font-size: 1rem;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 0.25rem;
}

.phone-desc {
  font-size: 0.875rem;
  color: #6b7280;
  line-height: 1.4;
}

.phone-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.phone-number {
  font-size: 1.125rem;
  font-weight: 700;
  color: #3b82f6;
  font-family: 'Courier New', monospace;
}

.action-buttons {
  display: flex;
  gap: 0.5rem;
}

.action-btn {
  font-size: 0.75rem;
  padding: 0.25rem 0.5rem;
}

.no-results {
  text-align: center;
  padding: 2rem;
}

/* 移动端适配 */
@media (max-width: 768px) {
  .phone-grid {
    grid-template-columns: 1fr;
  }
  
  .phone-actions {
    flex-direction: column;
    align-items: stretch;
  }
  
  .action-buttons {
    justify-content: center;
  }
  
  /* 移除移动端的滚动限制 */
}

/* 毛玻璃效果 */
.phone-card {
  backdrop-filter: blur(10px);
  background: rgba(249, 250, 251, 0.8);
}

.phone-card:hover {
  background: rgba(243, 244, 246, 0.9);
}

:global(html.dark .phone-directory-page) {
  background: rgb(var(--surface-0));
}

:global(html.dark .category-title) {
  color: rgb(var(--ink-800));
  border-color: rgb(var(--border-strong));
}

:global(html.dark .phone-card) {
  background: rgb(var(--surface-1));
  border-color: rgb(var(--border-default));
}

:global(html.dark .phone-card:hover) {
  background: rgb(var(--surface-2));
  border-color: rgb(var(--accent-400));
  box-shadow: 0 4px 12px rgb(0 0 0 / 0.24);
}

:global(html.dark .phone-name) {
  color: rgb(var(--ink-800));
}

:global(html.dark .phone-desc) {
  color: rgb(var(--ink-400));
}

:global(html.dark .phone-number) {
  color: rgb(var(--accent-300));
}

:global(html.dark .search-input .el-input__wrapper) {
  background: rgb(var(--surface-1));
  box-shadow: 0 0 0 1px rgb(var(--border-default)) inset;
}

:global(html.dark .search-input .el-input__inner) {
  color: rgb(var(--ink-100));
}

:global(html.dark .search-input .el-input__inner::placeholder) {
  color: rgb(var(--ink-400));
}

:global(html.dark .search-input .el-input__prefix),
:global(html.dark .search-input .el-input__suffix) {
  color: rgb(var(--ink-400));
}

:global(html.dark .no-results .el-empty__description) {
  color: rgb(var(--ink-400));
}
</style>
