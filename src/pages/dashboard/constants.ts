import type {
  DashboardMetricKey,
  DashboardMetricOption,
  DashboardQuickDateValue,
  DashboardTypeOption,
} from './types'

export const DASHBOARD_PAGE_PREFIX = 'dashboard-page'

export const DASHBOARD_MAX_METRICS = 16
export const DASHBOARD_MIN_METRICS = 1

export const DASHBOARD_METRIC_OPTIONS: DashboardMetricOption[] = [
  { key: 'adCost', label: '广告消耗', type: 'currency' },
  { key: 'impressions', label: '曝光', type: 'number' },
  { key: 'clicks', label: '点击', type: 'number' },
  { key: 'fans', label: '粉丝量', type: 'number' },
  { key: 'messageEntry', label: '私信进线', type: 'number' },
  { key: 'messageOpen', label: '私信开口', type: 'number' },
  { key: 'messageLead', label: '私信留资', type: 'number' },
  { key: 'groupBuyingLead', label: '团购线索', type: 'number' },
  { key: 'phone400', label: '400电话', type: 'number' },
  { key: 'orders', label: '下单数', type: 'number' },
  { key: 'formSubmit', label: '表单提交', type: 'number' },
  { key: 'totalLead', label: '总线索', type: 'number' },
  { key: 'newLead', label: '新客线索', type: 'number' },
  { key: 'validLead', label: '有效线索', type: 'number' },
  { key: 'invalidLead', label: '无效线索', type: 'number' },
  { key: 'duplicateLead', label: '重单线索', type: 'number' },
  { key: 'profileCreate', label: '建档数量', type: 'number' },
  { key: 'addV', label: '加V量', type: 'number' },
  { key: 'repeatContact', label: '客资重单', type: 'number' },
  { key: 'invalidRate', label: '无效占比', type: 'percent' },
  { key: 'duplicateRate', label: '重单占比', type: 'percent' },
  { key: 'profileCost', label: '建档成本', type: 'currency' },
  { key: 'visitRate', label: '上门率', type: 'percent' },
  { key: 'firstVisit', label: '初诊上门', type: 'number' },
  { key: 'firstDeal', label: '初诊成交', type: 'number' },
  { key: 'dealRate', label: '成交率', type: 'percent' },
  { key: 'firstRevenue', label: '初诊业绩', type: 'currency' },
  { key: 'first客单', label: '初诊客单', type: 'currency' },
  { key: 'repeatVisit', label: '复诊上门', type: 'number' },
  { key: 'repeatDeal', label: '复诊成交', type: 'number' },
  { key: 'repeatRevenue', label: '复诊业绩', type: 'currency' },
  { key: 'newRevenue', label: '新客业绩', type: 'currency' },
  { key: 'roi', label: '投产比', type: 'decimal' },
  { key: 'costPerThousand', label: '千爆成本', type: 'currency' },
  { key: 'costPerClick', label: '点击成本', type: 'currency' },
  { key: 'costPerFan', label: '粉丝成本', type: 'currency' },
  { key: 'costPerEntry', label: '进线成本', type: 'currency' },
  { key: 'costPerOpen', label: '开口成本', type: 'currency' },
  { key: 'costPerPhone', label: '留电成本', type: 'currency' },
  { key: 'costPerLead', label: '留咨成本', type: 'currency' },
  { key: 'costPerAddV', label: '加V成本', type: 'currency' },
  { key: 'costPerVisit', label: '上门成本', type: 'currency' },
  { key: 'clickRate', label: '点击率', type: 'percent' },
  { key: 'entryRate', label: '进线率', type: 'percent' },
  { key: 'openRate', label: '开口率', type: 'percent' },
  { key: 'leadRate', label: '留资率', type: 'percent' },
  { key: 'profileRate', label: '建档率', type: 'percent' },
  { key: 'addVRate', label: '加V率', type: 'percent' },
  { key: 'invalidRatio', label: '无效率', type: 'percent' },
]

export const DASHBOARD_DEFAULT_METRIC_KEYS: DashboardMetricKey[] = [
  'adCost',
  'messageOpen',
  'messageLead',
  'totalLead',
  'newLead',
  'validLead',
  'invalidLead',
  'duplicateLead',
  'profileCreate',
  'firstVisit',
  'firstDeal',
  'firstRevenue',
  'repeatVisit',
  'repeatRevenue',
  'newRevenue',
  'roi',
]

export const DASHBOARD_TYPE_OPTIONS: DashboardTypeOption[] = [
  {
    value: 'all',
    label: '全部',
    modules: [{ value: 'all', label: '全部' }],
  },
  {
    value: 'medical',
    label: '医疗类',
    modules: [
      { value: 'all', label: '全部' },
      { value: 'implant', label: '种植' },
      { value: 'ortho', label: '正畸' },
      { value: 'repair', label: '修复' },
    ],
  },
  {
    value: 'cosmetic',
    label: '美学类',
    modules: [
      { value: 'all', label: '全部' },
      { value: 'whitening', label: '美白' },
      { value: 'veneer', label: '贴面' },
      { value: 'facial', label: '颜面管理' },
    ],
  },
  {
    value: 'traffic',
    label: '流量类',
    modules: [
      { value: 'all', label: '全部' },
      { value: 'shortVideo', label: '短视频' },
      { value: 'live', label: '直播' },
      { value: 'searchAds', label: '搜索广告' },
    ],
  },
]

export const DASHBOARD_QUICK_DATE_OPTIONS: Array<{
  value: DashboardQuickDateValue
  label: string
}> = [
  { value: 'yesterday', label: '昨天' },
  { value: 'last3Days', label: '近三天' },
  { value: 'last7Days', label: '近七天' },
  { value: 'thisMonth', label: '本月' },
  { value: 'lastMonth', label: '上月' },
  { value: 'custom', label: '自定义' },
]