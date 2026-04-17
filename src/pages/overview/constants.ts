import type {
  OverviewFilters,
  OverviewLifecycleTag,
  OverviewSortState,
  OverviewShortcutKey,
  QuickDecisionItem,
} from './types'

export const ALL_FILTER_VALUE = 'all'

function padDateValue(value: number) {
  return `${value}`.padStart(2, '0')
}

export function formatDateInputValue(target: Date) {
  return [
    target.getFullYear(),
    padDateValue(target.getMonth() + 1),
    padDateValue(target.getDate()),
  ].join('-')
}

export function buildDefaultDateRange() {
  const today = new Date()
  const endDate = formatDateInputValue(today)
  const startDate = new Date(today)
  startDate.setDate(startDate.getDate() - 29)

  return {
    startDate: formatDateInputValue(startDate),
    endDate,
  }
}

export function buildDefaultOverviewFilters(): OverviewFilters {
  const { startDate, endDate } = buildDefaultDateRange()

  return {
    startDate,
    endDate,
    judgmentDate: endDate,
    selectedType: ALL_FILTER_VALUE,
    selectedModule: ALL_FILTER_VALUE,
    selectedStatus: ALL_FILTER_VALUE,
    selectedTag: ALL_FILTER_VALUE,
    keyword: '',
    shortcut: 'all',
  }
}

export const DEFAULT_SORT_STATE: OverviewSortState = {
  field: 'spend',
  direction: 'desc',
}

export const STATUS_FILTER_OPTIONS = [
  ALL_FILTER_VALUE,
  '上线',
  '下线',
] as const

export const TAG_FILTER_OPTIONS = [
  ALL_FILTER_VALUE,
  '探索',
  '起量',
  '稳定',
  '衰退',
  '复投',
  '尝试',
  '停止',
] as const

export const SHORTCUT_META: Record<
  OverviewShortcutKey,
  Pick<QuickDecisionItem, 'label' | 'description'>
> = {
  all: {
    label: '全部素材',
    description: '查看当前筛选范围内的全部素材。',
  },
  highSpend: {
    label: '高消耗素材',
    description: '优先查看当前周期消耗更高的素材。',
  },
  hasLead: {
    label: '有留资素材',
    description: '快速定位能带来私信留资的素材。',
  },
  hasVisit: {
    label: '有上门素材',
    description: '优先查看已经带来新客上门的素材。',
  },
}

export const TAG_HOVER_REASON: Record<OverviewLifecycleTag, string> = {
  探索: '实际上线天数不超过 7 天，且历史计划验证不足，当前判定为探索。',
  起量: '最近 3 日日均私信留资达到门槛，且较前 3 天增长，当前判定为起量。',
  稳定: '最近 3 天核心指标相较前 3 天波动在合理范围内，当前判定为稳定。',
  衰退: '最近 3 天结果指标下滑，且原因指标同步走坏，当前判定为衰退。',
  复投: '下线前最近 7 个活跃日整体表现仍优，具备重新投放价值。',
  尝试: '下线前最近 7 个活跃日表现一般，可在小量预算下再次验证。',
  停止: '下线前最近 7 个活跃日表现偏弱，不建议继续投入。',
}

export const BADGE_TONE_MAP = {
  online: {
    text: '#103c25',
    background: '#f6f6f3',
    border: '#e0e0d9',
  },
  offline: {
    text: '#9e0a0a',
    background: '#fff4f5',
    border: 'rgba(230, 0, 35, 0.24)',
  },
  explore: {
    text: '#62625b',
    background: '#f6f6f3',
    border: '#e5e5e0',
  },
  growth: {
    text: '#e60023',
    background: '#fff0f2',
    border: 'rgba(230, 0, 35, 0.24)',
  },
  stable: {
    text: '#62625b',
    background: '#f6f6f3',
    border: '#e5e5e0',
  },
  decline: {
    text: '#9e0a0a',
    background: '#fff4f5',
    border: 'rgba(230, 0, 35, 0.24)',
  },
  retry: {
    text: '#103c25',
    background: '#f6f6f3',
    border: '#e0e0d9',
  },
  trial: {
    text: '#62625b',
    background: '#f6f6f3',
    border: '#e5e5e0',
  },
  stop: {
    text: '#9e0a0a',
    background: '#fff4f5',
    border: 'rgba(230, 0, 35, 0.24)',
  },
  stage: {
    text: '#e60023',
    background: '#fff0f2',
    border: 'rgba(230, 0, 35, 0.24)',
  },
  neutral: {
    text: '#62625b',
    background: '#f6f6f3',
    border: '#e5e5e0',
  },
  attributed: {
    text: '#103c25',
    background: '#f6f6f3',
    border: '#e0e0d9',
  },
  noAttribution: {
    text: '#9e0a0a',
    background: '#fff4f5',
    border: 'rgba(230, 0, 35, 0.24)',
  },
  mixed: {
    text: '#62625b',
    background: '#f6f6f3',
    border: '#e5e5e0',
  },
  info: {
    text: '#e60023',
    background: '#fff0f2',
    border: 'rgba(230, 0, 35, 0.24)',
  },
} as const

export const TREND_METRIC_OPTIONS = [
  { key: 'spend', label: '消耗', type: 'currency' },
  { key: 'threeSecondRate', label: '3秒停留', type: 'percent' },
  { key: 'ctr', label: '点击率', type: 'percent' },
  { key: 'conversionRate', label: '转化率', type: 'percent' },
  { key: 'messageLead', label: '私信留资', type: 'count' },
  { key: 'newCustomerDeal', label: '新客成交', type: 'count' },
  { key: 'roi', label: 'ROI', type: 'ratio' },
] as const
