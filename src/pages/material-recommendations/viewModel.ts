import type {
  MaterialRecommendationItem,
  MaterialRecommendationsFilters,
  MaterialRecommendationsResponse,
} from './types'
import { formatRecommendationNumber } from './utils/format'

export type RecommendationActionKind = 'stop' | 'retry'
export type RecommendationSegment = 'all' | 'review' | 'high' | 'duplicate' | 'stop' | 'retry'
export type RecommendationEvidenceTab = 'reason' | 'profile' | 'chain' | 'duplicate'

export interface RecommendationMetricView {
  label: string
  value: string
  tone?: 'strong' | 'warning' | 'muted'
  note?: string
}

export interface RecommendationDiagnosisTag {
  label: string
  tone?: 'strong' | 'warning' | 'muted'
}

export interface RecommendationFieldView {
  label: string
  value: string
  wide?: boolean
}

export interface RecommendationRiskItem {
  label: string
  level: 'blocker' | 'warning' | 'info'
  message: string
  action: string
}

export interface RecommendationResolutionRule {
  when: string
  then: string
}

export interface RecommendationChainStepView {
  label: string
  value: string
  note: string
  tone?: 'warning' | 'muted'
  hint?: string
}

export interface MaterialRecommendationQueueEntry {
  id: string
  actionKind: RecommendationActionKind
  actionLabel: string
  executionLabel: string
  executionNote: string
  handlingLabel: string
  item: MaterialRecommendationItem
  relatedItem?: MaterialRecommendationItem
  relatedActionKind?: RecommendationActionKind
  reason: string
  conclusion: string
  metaText: string
  quickMetrics: RecommendationMetricView[]
  listMetrics: RecommendationMetricView[]
  evidenceMetrics: RecommendationMetricView[]
  chainMetrics: RecommendationMetricView[]
  chainSteps: RecommendationChainStepView[]
  primaryJudgementMetrics: RecommendationMetricView[]
  profileItems: RecommendationFieldView[]
  executionSteps: string[]
  resolutionRules: RecommendationResolutionRule[]
  reviewPoints: string[]
  reviewSummary: string
  decisionFacts: RecommendationFieldView[]
  riskItems: RecommendationRiskItem[]
  reasonTags: RecommendationDiagnosisTag[]
  qualityTags: RecommendationDiagnosisTag[]
  reviewBadges: string[]
  dataQualityWarnings: string[]
  copyText: string
  sortScore: number
  confidenceLabel: string
  sourceActionKind?: RecommendationActionKind
  hasActionConflict: boolean
  needsReview: boolean
  riskLevel: 'blocker' | 'review' | 'clear'
}

export function getRecommendationEntryKey(entry: MaterialRecommendationQueueEntry) {
  return entry.id
}

export function getRecommendationActionLabel(entry: MaterialRecommendationQueueEntry) {
  return entry.actionLabel
}

export function getRecommendationReason(entry: MaterialRecommendationQueueEntry) {
  return entry.reason
}

export function getActionLabel(actionKind: RecommendationActionKind) {
  return actionKind === 'stop' ? '建议停投' : '建议上线'
}

export function getTaskGroupLabel(actionKind: RecommendationActionKind) {
  return actionKind === 'stop' ? '需要停投' : '建议上线'
}

export function decodeRecommendationEntryRouteId(routeId: string | undefined) {
  if (!routeId) {
    return ''
  }

  try {
    return decodeURIComponent(routeId)
  } catch {
    return routeId
  }
}

export function getRecommendationDetailPath(
  entry: MaterialRecommendationQueueEntry,
  filters?: MaterialRecommendationsFilters,
) {
  const path = `/material-recommendations/${encodeURIComponent(getRecommendationEntryKey(entry))}`
  if (!filters) {
    return path
  }

  const params = new URLSearchParams({
    startDate: filters.startDate,
    endDate: filters.endDate,
    judgmentDate: filters.judgmentDate,
    selectedType: filters.selectedType,
    selectedModule: filters.selectedModule,
  })

  return `${path}?${params.toString()}`
}

function toNumber(value: number | null | undefined) {
  return typeof value === 'number' && !Number.isNaN(value) ? value : 0
}

function formatRate(numerator: number | null | undefined, denominator: number | null | undefined) {
  const safeDenominator = toNumber(denominator)
  if (safeDenominator <= 0) {
    return '--'
  }

  return `${formatRecommendationNumber((toNumber(numerator) / safeDenominator) * 100, 1)}%`
}

function formatCost(spend: number | null | undefined, count: number | null | undefined) {
  const safeCount = toNumber(count)
  if (safeCount <= 0) {
    return '--'
  }

  return formatRecommendationNumber(toNumber(spend) / safeCount, 0)
}

function formatMoney(value: number | null | undefined) {
  const formatted = formatRecommendationNumber(value, 0)
  return formatted === '--' ? formatted : `¥${formatted}`
}

function formatCostMoney(spend: number | null | undefined, count: number | null | undefined) {
  const formatted = formatCost(spend, count)
  return formatted === '--' ? formatted : `¥${formatted}`
}

function getValidLeadCost(item: MaterialRecommendationItem) {
  const validLead = toNumber(item.validLead)
  if (validLead <= 0) {
    return null
  }

  return toNumber(item.spend) / validLead
}

function getVisitRate(item: MaterialRecommendationItem) {
  const validLead = toNumber(item.validLead)
  if (validLead <= 0) {
    return null
  }

  return toNumber(item.firstVisit) / validLead
}

function formatChainSample(item: MaterialRecommendationItem) {
  return `私信 ${formatRecommendationNumber(item.messageLead, 0)} / 有效 ${formatRecommendationNumber(
    item.validLead,
    0,
  )} / 初诊 ${formatRecommendationNumber(item.firstVisit, 0)}`
}

function buildSampleReliability(item: MaterialRecommendationItem): RecommendationMetricView {
  const messageLead = toNumber(item.messageLead)
  const validLead = toNumber(item.validLead)
  const firstVisit = toNumber(item.firstVisit)
  const sampleText = formatChainSample(item)

  if (messageLead === 0 && validLead === 0 && firstVisit === 0) {
    return {
      label: '样本可信度',
      value: '无样本',
      tone: 'warning',
      note: 'ROI 不参与放量判断',
    }
  }

  if (validLead > messageLead || (firstVisit > validLead && firstVisit > 0)) {
    return {
      label: '样本可信度',
      value: '异常',
      tone: 'warning',
      note: sampleText,
    }
  }

  if (messageLead < 5) {
    return {
      label: '样本可信度',
      value: '偏低',
      tone: 'muted',
      note: sampleText,
    }
  }

  return {
    label: '样本可信度',
    value: '可参考',
    note: sampleText,
  }
}

function buildReason(item: MaterialRecommendationItem) {
  return (
    item.suggestionReason?.trim() ||
    item.decisionConclusion?.trim() ||
    '暂无完整依据，请结合右侧指标人工核对。'
  )
}

function buildMetaText(item: MaterialRecommendationItem) {
  return [item.status, item.typeName, item.moduleName, item.tag].filter(Boolean).join(' / ') || '--'
}

function pushUniqueTag(
  tags: RecommendationDiagnosisTag[],
  label: string,
  tone: RecommendationDiagnosisTag['tone'] = 'warning',
) {
  if (tags.some((tag) => tag.label === label)) {
    return
  }

  tags.push({ label, tone })
}

function buildReasonTags(
  actionKind: RecommendationActionKind,
  item: MaterialRecommendationItem,
): RecommendationDiagnosisTag[] {
  const tags: RecommendationDiagnosisTag[] = []
  const roi = toNumber(item.roi)
  const spend = toNumber(item.spend)
  const validLead = toNumber(item.validLead)
  const firstVisit = toNumber(item.firstVisit)
  const validLeadCost = getValidLeadCost(item)
  const visitRate = getVisitRate(item)
  const firstUnitPrice = toNumber(item.firstUnitPrice)
  const reasonText = `${item.tag || ''} ${item.decisionAction || ''} ${item.decisionConclusion || ''} ${
    item.suggestionReason || ''
  }`

  if (actionKind === 'stop') {
    if ((spend > 0 && roi < 1) || /ROI\s*<\s*1|ROI ?低|投产/.test(reasonText)) {
      pushUniqueTag(tags, 'ROI低')
    }

    if ((validLeadCost !== null && validLeadCost >= 300) || /成本高|获客成本|有效成本/.test(reasonText)) {
      pushUniqueTag(tags, '获客成本高')
    }

    if (validLead > 0 && firstVisit <= 0) {
      pushUniqueTag(tags, '无上门')
    } else if ((visitRate !== null && visitRate < 0.18) || /上门率低|到诊低|后链路/.test(reasonText)) {
      pushUniqueTag(tags, '上门率低')
    }

    if ((firstUnitPrice > 0 && firstUnitPrice < 1000) || /客单低|客单价低|单价低/.test(reasonText)) {
      pushUniqueTag(tags, '客单低')
    }

    if (validLead <= 0 && spend >= 1000) {
      pushUniqueTag(tags, '有效线索少')
    }

    if (spend >= 3000 && firstVisit <= 0) {
      pushUniqueTag(tags, '消耗已高')
    }

    if (tags.length === 0) {
      pushUniqueTag(tags, '规则命中停投')
    }
  } else {
    if (roi >= 1 || /ROI.*支撑|ROI.*回升|投产.*支撑/.test(reasonText)) {
      pushUniqueTag(tags, 'ROI有支撑', 'strong')
    }

    if (validLeadCost !== null && validLeadCost < 300) {
      pushUniqueTag(tags, '成本可控', 'strong')
    }

    if ((visitRate !== null && visitRate >= 0.18) || firstVisit > 0) {
      pushUniqueTag(tags, '上门稳定', 'strong')
    }

    if (firstUnitPrice >= 1000 || /客单.*支撑|单价.*支撑/.test(reasonText)) {
      pushUniqueTag(tags, '客单可参考', 'strong')
    }

    if (validLead >= 5) {
      pushUniqueTag(tags, '有效线索足', 'strong')
    }

    if (tags.length === 0) {
      pushUniqueTag(tags, '规则命中上线', 'strong')
    }
  }

  return tags.slice(0, 3)
}

function buildQualityTags(
  hasActionConflict: boolean,
  dataQualityWarnings: string[],
  hasRelatedItem: boolean,
): RecommendationDiagnosisTag[] {
  const tags: RecommendationDiagnosisTag[] = []

  if (hasActionConflict) {
    pushUniqueTag(tags, '动作冲突', 'warning')
  }

  dataQualityWarnings.forEach((warning) => {
    if (/样本为 0/.test(warning)) {
      pushUniqueTag(tags, '样本不足', 'muted')
      return
    }

    if (/高于/.test(warning)) {
      pushUniqueTag(tags, '数据冲突', 'muted')
      return
    }

    pushUniqueTag(tags, '短期异常', 'muted')
  })

  if (hasRelatedItem) {
    pushUniqueTag(tags, '重复命中', 'muted')
  }

  if (tags.length === 0) {
    pushUniqueTag(tags, '可信度高', 'strong')
  }

  return tags
}

function buildMetricByKey(
  key: 'roi' | 'validCost' | 'visitRate' | 'unitPrice' | 'spend' | 'validLead' | 'score',
  item: MaterialRecommendationItem,
): RecommendationMetricView {
  const spend = toNumber(item.spend)
  if (key === 'roi') {
    return {
      label: 'ROI',
      value: formatRecommendationNumber(item.roi, 2),
      tone: toNumber(item.roi) < 1 && spend > 0 ? 'warning' : 'strong',
    }
  }

  if (key === 'validCost') {
    return {
      label: '有效成本',
      value: formatCostMoney(item.spend, item.validLead),
      tone: toNumber(item.validLead) <= 0 && spend > 0 ? 'warning' : undefined,
    }
  }

  if (key === 'visitRate') {
    return {
      label: '上门率',
      value: formatRate(item.firstVisit, item.validLead),
      tone: toNumber(item.validLead) <= 0 ? 'muted' : undefined,
    }
  }

  if (key === 'unitPrice') {
    return {
      label: '客单',
      value: formatMoney(item.firstUnitPrice),
      tone: typeof item.firstUnitPrice === 'number' && item.firstUnitPrice > 0 ? undefined : 'muted',
    }
  }

  if (key === 'validLead') {
    return {
      label: '有效线索',
      value: formatRecommendationNumber(item.validLead, 0),
      tone: toNumber(item.validLead) <= 0 && spend > 0 ? 'warning' : undefined,
    }
  }

  if (key === 'score') {
    return {
      label: '评分',
      value: formatRecommendationNumber(item.finalScore, 1),
      tone: 'muted',
    }
  }

  return {
    label: '消耗',
    value: formatMoney(item.spend),
    tone: spend >= 3000 ? 'warning' : undefined,
  }
}

function getMetricKeyForReasonTag(tag: RecommendationDiagnosisTag) {
  if (/ROI/.test(tag.label)) {
    return 'roi' as const
  }

  if (/成本/.test(tag.label)) {
    return 'validCost' as const
  }

  if (/上门|到诊/.test(tag.label)) {
    return 'visitRate' as const
  }

  if (/客单|单价/.test(tag.label)) {
    return 'unitPrice' as const
  }

  if (/有效线索/.test(tag.label)) {
    return 'validLead' as const
  }

  if (/消耗/.test(tag.label)) {
    return 'spend' as const
  }

  if (/评分/.test(tag.label)) {
    return 'score' as const
  }

  return undefined
}

function buildDiagnosisMetrics(
  item: MaterialRecommendationItem,
  reasonTags: RecommendationDiagnosisTag[],
): RecommendationMetricView[] {
  const metricKeys = reasonTags
    .map(getMetricKeyForReasonTag)
    .filter((key): key is NonNullable<ReturnType<typeof getMetricKeyForReasonTag>> => Boolean(key))
  const uniqueMetricKeys = Array.from(new Set(metricKeys))

  ;(['roi', 'validCost', 'visitRate'] as const).forEach((fallbackKey) => {
    if (uniqueMetricKeys.length >= 3 || uniqueMetricKeys.includes(fallbackKey)) {
      return
    }
    uniqueMetricKeys.push(fallbackKey)
  })

  return uniqueMetricKeys.slice(0, 3).map((key) => buildMetricByKey(key, item))
}

function buildQuickMetrics(
  actionKind: RecommendationActionKind,
  item: MaterialRecommendationItem,
  needsReview: boolean,
  hasActionConflict: boolean,
  riskLevel: MaterialRecommendationQueueEntry['riskLevel'],
): RecommendationMetricView[] {
  const messageLead = toNumber(item.messageLead)
  const validLead = toNumber(item.validLead)
  const firstVisit = toNumber(item.firstVisit)
  const hasChainWarning =
    firstVisit > validLead ||
    validLead > messageLead
  const hasNoChainSample = messageLead === 0 && validLead === 0 && firstVisit === 0
  const effectiveCost: RecommendationMetricView = {
    label: '有效成本',
    value: formatCost(item.spend, item.validLead),
    tone: hasChainWarning || hasNoChainSample ? 'warning' : undefined,
    note: `消耗 ${formatRecommendationNumber(item.spend, 0)}`,
  }

  const actionMetric: RecommendationMetricView = {
    label: riskLevel === 'blocker' ? '执行状态' : '建议动作',
    value: riskLevel === 'blocker' ? '禁止直投' : getActionLabel(actionKind),
    tone: needsReview ? 'warning' : 'strong',
    note: hasActionConflict ? '退回复核后再判断' : needsReview ? '先复核再执行' : '可进入执行核对',
  }

  const resultMetric: RecommendationMetricView = {
    label: '结果效率',
    value: `ROI ${formatRecommendationNumber(item.roi, 2)}`,
    tone: needsReview ? 'muted' : 'strong',
    note: needsReview
      ? `仅供参考 / 评分 ${formatRecommendationNumber(item.finalScore, 1)}`
      : `评分 ${formatRecommendationNumber(item.finalScore, 1)}`,
  }

  const spendMetric: RecommendationMetricView = {
    label: actionKind === 'stop' ? '投入消耗' : '成本压力',
    value: actionKind === 'stop' ? formatRecommendationNumber(item.spend, 0) : effectiveCost.value,
    tone: effectiveCost.tone,
    note:
      actionKind === 'stop'
        ? `有效成本 ${effectiveCost.value}`
        : `有效成本 / 消耗 ${formatRecommendationNumber(item.spend, 0)}`,
  }

  const chainMetric = buildSampleReliability(item)

  return [actionMetric, resultMetric, spendMetric, chainMetric]
}

function resolveDecisionActionKind(action: string | null | undefined): RecommendationActionKind | undefined {
  const normalizedAction = action?.trim()
  if (!normalizedAction) {
    return undefined
  }

  if (/停|暂停|停止|终止|下线|不投|放弃/.test(normalizedAction)) {
    return 'stop'
  }

  if (/上线|复投|再试|继续|小量|加量|可投|保留|测试|尝试/.test(normalizedAction)) {
    return 'retry'
  }

  return undefined
}

function buildDataQualityWarnings(item: MaterialRecommendationItem) {
  const warnings: string[] = []
  const messageLead = toNumber(item.messageLead)
  const validLead = toNumber(item.validLead)
  const firstVisit = toNumber(item.firstVisit)

  if (validLead > messageLead) {
    warnings.push('有效留资高于私信留资，链路口径需复核')
  }

  if (firstVisit > validLead && firstVisit > 0) {
    warnings.push('初诊到诊高于有效留资，需确认归因口径')
  }

  if (messageLead === 0 && validLead === 0 && firstVisit === 0) {
    warnings.push('链路样本为 0，不宜只看评分或 ROI')
  }

  return warnings
}

function buildListMetrics(
  item: MaterialRecommendationItem,
  reasonTags: RecommendationDiagnosisTag[],
): RecommendationMetricView[] {
  return buildDiagnosisMetrics(item, reasonTags)
}

function buildEvidenceMetrics(item: MaterialRecommendationItem): RecommendationMetricView[] {
  const messageLead = toNumber(item.messageLead)
  const validLead = toNumber(item.validLead)
  const firstVisit = toNumber(item.firstVisit)

  return [
    { label: '消耗', value: formatRecommendationNumber(item.spend, 0), note: '统计区间' },
    { label: '私信留资', value: formatRecommendationNumber(item.messageLead, 0), note: '入口线索' },
    {
      label: '有效留资',
      value: formatRecommendationNumber(item.validLead, 0),
      tone: validLead > messageLead ? 'warning' : undefined,
      note: '有效 / 私信',
    },
    {
      label: '初诊到诊',
      value: formatRecommendationNumber(item.firstVisit, 0),
      tone: firstVisit > validLead && firstVisit > 0 ? 'warning' : undefined,
      note: '初诊 / 有效',
    },
  ]
}

function buildChainMetrics(item: MaterialRecommendationItem): RecommendationMetricView[] {
  const messageLead = toNumber(item.messageLead)
  const validLead = toNumber(item.validLead)
  const firstVisit = toNumber(item.firstVisit)
  const hasNoChainSample = messageLead === 0 && validLead === 0 && firstVisit === 0

  return [
    {
      label: '私信有效率',
      value: formatRate(item.validLead, item.messageLead),
      tone: validLead > messageLead || hasNoChainSample ? 'warning' : undefined,
      note: '有效 / 私信',
    },
    {
      label: '有效到诊率',
      value: formatRate(item.firstVisit, item.validLead),
      tone: firstVisit > validLead || hasNoChainSample ? 'warning' : undefined,
      note: '初诊 / 有效',
    },
    {
      label: '有效成本',
      value: formatCost(item.spend, item.validLead),
      tone: validLead <= 0 && toNumber(item.spend) > 0 ? 'warning' : undefined,
      note: '消耗 / 有效',
    },
    {
      label: '到诊成本',
      value: formatCost(item.spend, item.firstVisit),
      tone: firstVisit <= 0 && toNumber(item.spend) > 0 ? 'warning' : undefined,
      note: '消耗 / 初诊',
    },
  ]
}

function buildChainSteps(item: MaterialRecommendationItem): RecommendationChainStepView[] {
  const messageLead = toNumber(item.messageLead)
  const validLead = toNumber(item.validLead)
  const firstVisit = toNumber(item.firstVisit)
  const hasNoChainSample = messageLead === 0 && validLead === 0 && firstVisit === 0
  const hasValidLeadWarning = validLead > messageLead
  const hasFirstVisitWarning = firstVisit > validLead && firstVisit > 0

  return [
    {
      label: '私信',
      value: formatRecommendationNumber(item.messageLead, 0),
      note: '线索入口',
      tone: hasNoChainSample ? 'muted' : undefined,
      hint: hasNoChainSample ? '样本为 0' : undefined,
    },
    {
      label: '有效',
      value: formatRecommendationNumber(item.validLead, 0),
      note: `有效率 ${formatRate(item.validLead, item.messageLead)}`,
      tone: hasValidLeadWarning ? 'warning' : hasNoChainSample ? 'muted' : undefined,
      hint: hasValidLeadWarning
        ? '有效高于私信，检查口径'
        : hasNoChainSample
          ? '样本为 0'
          : undefined,
    },
    {
      label: '初诊',
      value: formatRecommendationNumber(item.firstVisit, 0),
      note: `到诊率 ${formatRate(item.firstVisit, item.validLead)}`,
      tone: hasFirstVisitWarning ? 'warning' : hasNoChainSample ? 'muted' : undefined,
      hint: hasFirstVisitWarning
        ? '初诊高于有效，检查归因'
        : hasNoChainSample
          ? '样本为 0'
          : undefined,
    },
  ]
}

function buildPrimaryJudgementMetrics(
  actionKind: RecommendationActionKind,
  item: MaterialRecommendationItem,
  riskLevel: MaterialRecommendationQueueEntry['riskLevel'],
  hasActionConflict: boolean,
  dataQualityWarnings: string[],
): RecommendationMetricView[] {
  const effectiveCost = formatCost(item.spend, item.validLead)
  const firstVisitCost = formatCost(item.spend, item.firstVisit)
  const chainSample = `${formatRecommendationNumber(item.messageLead, 0)} / ${formatRecommendationNumber(
    item.validLead,
    0,
  )} / ${formatRecommendationNumber(item.firstVisit, 0)}`
  const sampleReliability = buildSampleReliability(item)

  if (riskLevel !== 'clear') {
    return [
      {
        label: '阻断级别',
        value: riskLevel === 'blocker' ? '阻断执行' : '带风险',
        tone: 'warning',
        note: riskLevel === 'blocker' ? '先复核再判断' : '核样本后执行',
      },
      {
        label: '风险来源',
        value: hasActionConflict ? '动作冲突' : dataQualityWarnings[0] || '链路异常',
        tone: 'warning',
        note: '优先处理',
      },
      {
        label: sampleReliability.label,
        value: sampleReliability.value,
        tone: sampleReliability.tone,
        note: sampleReliability.note,
      },
    ]
  }

  if (actionKind === 'stop') {
    return [
      { label: '投入消耗', value: formatRecommendationNumber(item.spend, 0), note: '统计区间' },
      { label: '有效成本', value: effectiveCost, note: '消耗 / 有效' },
      { label: '链路样本', value: chainSample, note: '私信 / 有效 / 初诊' },
    ]
  }

  return [
    { label: '有效成本', value: effectiveCost, note: '先看获客成本' },
    { label: '到诊成本', value: firstVisitCost, note: '再看到诊成本' },
    { label: '样本可信度', value: dataQualityWarnings.length > 0 ? '需复核' : '可参考', note: chainSample },
  ]
}

function buildProfileItems(item: MaterialRecommendationItem): RecommendationFieldView[] {
  return [
    {
      label: '标准素材名',
      value: item.canonicalMaterialName || item.primaryMaterialName || '--',
      wide: true,
    },
    { label: '素材状态', value: item.status || '--' },
    { label: '类型', value: item.typeName || '--' },
    { label: '模块', value: item.moduleName || '--' },
    { label: '标签', value: item.tag || '--' },
    { label: '原始动作', value: item.decisionAction || '--' },
  ]
}

function buildDecisionFacts(
  actionKind: RecommendationActionKind,
  item: MaterialRecommendationItem,
  needsReview: boolean,
): RecommendationFieldView[] {
  return [
    { label: '核对状态', value: needsReview ? '先人工复核' : '可进入执行核对' },
    { label: '系统原建议', value: getActionLabel(actionKind) },
    { label: '原始动作', value: item.decisionAction || '--' },
    { label: '素材状态', value: item.status || '--' },
  ]
}

function buildConfidenceLabel(item: MaterialRecommendationItem, hasRelatedItem: boolean) {
  const dataQualityWarnings = buildDataQualityWarnings(item)
  if (dataQualityWarnings.length > 0) {
    return '证据需复核'
  }

  const evidenceCount = [
    Boolean(item.suggestionReason?.trim()),
    Boolean(item.decisionConclusion?.trim()),
    typeof item.finalScore === 'number',
    typeof item.spend === 'number',
    hasRelatedItem,
  ].filter(Boolean).length

  if (evidenceCount >= 4) {
    return '证据较完整'
  }

  if (evidenceCount >= 2) {
    return '需补充判断'
  }

  return '证据偏少'
}

function buildRiskLevel(
  hasActionConflict: boolean,
  dataQualityWarnings: string[],
): MaterialRecommendationQueueEntry['riskLevel'] {
  if (hasActionConflict) {
    return 'blocker'
  }

  if (dataQualityWarnings.length > 0) {
    return 'review'
  }

  return 'clear'
}

function buildExecutionCopy(
  actionKind: RecommendationActionKind,
  hasActionConflict: boolean,
  dataQualityWarnings: string[],
) {
  if (hasActionConflict) {
    return {
      executionLabel: '先复核',
      executionNote: '原始动作与当前建议不一致，先确认口径和投放状态。',
    }
  }

  if (dataQualityWarnings.length > 0) {
    return {
      executionLabel: '带风险核对',
      executionNote: '链路口径存在异常，先核样本和归因，再决定是否执行。',
    }
  }

  if (actionKind === 'stop') {
    return {
      executionLabel: '执行停投核对',
      executionNote: '优先核对消耗、有效成本和素材状态，确认后再停投。',
    }
  }

  return {
    executionLabel: '小量上线核对',
    executionNote: '先小量验证 ROI 和有效成本，避免直接放量。',
  }
}

function buildExecutionSteps(
  actionKind: RecommendationActionKind,
  riskLevel: MaterialRecommendationQueueEntry['riskLevel'],
) {
  if (riskLevel === 'blocker') {
    return [
      '先核对原始动作与当前队列是否来自同一统计区间。',
      '确认素材当前状态、投放计划和账户侧动作是否一致。',
      '复核完成前不要把摘要直接转成投放执行单。',
    ]
  }

  if (riskLevel === 'review') {
    return [
      '先核对链路样本和归因口径，确认异常不是统计口径导致。',
      '复核有效成本、到诊成本和素材当前状态后再执行。',
      actionKind === 'stop'
        ? '若异常排除后仍低效，再进入停投核对。'
        : '若异常排除且成本仍可控，只做小量上线验证。',
    ]
  }

  if (actionKind === 'stop') {
    return [
      '优先核对消耗、有效成本和到诊链路。',
      '确认没有高价值转化后进入停投。',
      '保留同模块其他素材继续观察，不做一刀切调整。',
    ]
  }

  return [
    '仅做小量上线验证，不直接放量。',
    '观察有效成本和到诊链路是否稳定。',
    '达到目标成本后再扩大预算。',
  ]
}

function buildHandlingLabel(
  actionKind: RecommendationActionKind,
  sourceActionKind: RecommendationActionKind | undefined,
  riskLevel: MaterialRecommendationQueueEntry['riskLevel'],
) {
  if (riskLevel === 'blocker') {
    return sourceActionKind === 'stop'
      ? '维持当前停投，退回复核'
      : '退回复核，禁止直投'
  }

  if (riskLevel === 'review') {
    return '退回复核，核归因后判断'
  }

  return actionKind === 'stop' ? '进入停投核对' : '小量上线观察'
}

function buildResolutionRules(
  actionKind: RecommendationActionKind,
  riskLevel: MaterialRecommendationQueueEntry['riskLevel'],
): RecommendationResolutionRule[] {
  if (riskLevel === 'blocker') {
    return [
      { when: '口径不一致', then: '暂不执行本条建议，退回复核。' },
      { when: '账户侧仍下线/暂停且原始停投有效', then: '维持停投，不进入上线验证。' },
      { when: '原始动作已过期且链路修正后有效', then: '只允许小量上线验证。' },
      { when: '归因异常无法解释', then: '退回复核，不生成执行动作。' },
    ]
  }

  if (riskLevel === 'review') {
    return [
      {
        when: '归因口径可解释',
        then: actionKind === 'stop' ? '进入停投核对。' : '小量上线观察。',
      },
      { when: '归因口径不可解释', then: '退回复核，暂不执行。' },
    ]
  }

  if (actionKind === 'stop') {
    return [
      { when: '消耗和有效成本确认低效', then: '进入停投核对。' },
      { when: '仍有高价值转化', then: '暂不停投，继续观察同模块素材。' },
    ]
  }

  return [
    { when: '有效成本和到诊链路稳定', then: '小量上线观察。' },
    { when: '成本快速恶化', then: '停止上线并退回复核。' },
  ]
}

function buildRiskItems(
  actionKind: RecommendationActionKind,
  item: MaterialRecommendationItem,
  hasActionConflict: boolean,
): RecommendationRiskItem[] {
  const riskItems: RecommendationRiskItem[] = []
  const messageLead = toNumber(item.messageLead)
  const validLead = toNumber(item.validLead)
  const firstVisit = toNumber(item.firstVisit)

  if (hasActionConflict) {
    riskItems.push({
      label: '动作冲突',
      level: 'blocker',
      message: `队列为「${getActionLabel(actionKind)}」，原始动作是「${item.decisionAction || '--'}」。`,
      action: '先确认统计区间和投放状态，复核完成前不要直接执行。',
    })
  }

  if (validLead > messageLead) {
    riskItems.push({
      label: '留资口径',
      level: 'warning',
      message: '有效留资高于私信留资，链路入口数据不闭合。',
      action: '核对有效留资口径，再判断成本是否可信。',
    })
  }

  if (firstVisit > validLead && firstVisit > 0) {
    riskItems.push({
      label: '归因口径',
      level: 'warning',
      message: '初诊到诊高于有效留资，到诊归因可能跨口径。',
      action: '核对到诊归因口径，避免只看 ROI 和评分。',
    })
  }

  if (messageLead === 0 && validLead === 0 && firstVisit === 0) {
    riskItems.push({
      label: '样本不足',
      level: 'warning',
      message: '当前链路样本为 0，不足以支撑直接执行。',
      action: '补充样本或拉长观察区间后再判断。',
    })
  }

  if (riskItems.length === 0) {
    riskItems.push({
      label: '风险状态',
      level: 'info',
      message: '未发现动作冲突或链路倒挂。',
      action: '按建议动作做人工核对后再执行。',
    })
  }

  return riskItems
}

function buildReviewPoints(
  actionKind: RecommendationActionKind,
  item: MaterialRecommendationItem,
  relatedItem: MaterialRecommendationItem | undefined,
  relatedActionKind: RecommendationActionKind | undefined,
  hasActionConflict: boolean,
) {
  const actionLabel = getActionLabel(actionKind)
  const sourceActionPoint =
    hasActionConflict
      ? `原始结论为「${item.decisionAction}」，与当前队列动作不一致，必须先人工复核。`
      : `当前建议：${actionLabel}；素材状态：${item.status || '--'}；标签：${item.tag || '--'}。`
  const relatedPoint =
    relatedItem && relatedActionKind
      ? `同一标准素材也命中「${getActionLabel(relatedActionKind)}」，需要合并看两路依据。`
      : `同类口径：${item.typeName || '--'} / ${item.moduleName || '--'}，当前接口没有同类排行，不强行做空对比。`

  const chainPoint = `链路：私信 ${formatRecommendationNumber(item.messageLead, 0)} / 有效 ${formatRecommendationNumber(
    item.validLead,
    0,
  )} / 初诊 ${formatRecommendationNumber(item.firstVisit, 0)}；有效成本 ${formatCost(
    item.spend,
    item.validLead,
  )}。`

  return [
    hasActionConflict ? sourceActionPoint : null,
    chainPoint,
    relatedItem && relatedActionKind ? relatedPoint : null,
  ].filter(Boolean) as string[]
}

function buildReviewSummary(hasActionConflict: boolean, dataQualityWarnings: string[]) {
  return [
    hasActionConflict ? '原始结论与当前建议桶不一致' : null,
    ...dataQualityWarnings,
  ]
    .filter(Boolean)
    .join('；')
}

function buildSortScore(
  actionKind: RecommendationActionKind,
  item: MaterialRecommendationItem,
  hasRelatedItem: boolean,
  needsReview: boolean,
) {
  const finalScore = toNumber(item.finalScore)
  const spend = toNumber(item.spend)
  const roi = toNumber(item.roi)
  const priorityGroup = needsReview
    ? 6
    : hasRelatedItem
      ? 5
    : item.isHighPriority && actionKind === 'stop'
      ? 4
      : item.isHighPriority && actionKind === 'retry'
        ? 3
        : actionKind === 'stop'
          ? 2
          : 1
  const withinGroup =
    actionKind === 'stop'
      ? Math.log10(spend + 1) * 100 + (100 - finalScore) * 10
      : finalScore * 10 + roi * 100 + Math.log10(spend + 1)

  return priorityGroup * 1_000_000 + withinGroup
}

function buildCopyText(entry: Omit<MaterialRecommendationQueueEntry, 'copyText'>) {
  const { item } = entry
  const originalAction =
    item.decisionAction && item.decisionAction !== entry.actionLabel
      ? `原始结论：${item.decisionAction}`
      : null
  const related =
    entry.relatedItem && entry.relatedActionKind
      ? `重复命中：同一标准素材也命中${getActionLabel(entry.relatedActionKind)}，请合并核对两路依据。`
      : null
  const warnings =
    entry.dataQualityWarnings.length > 0
      ? `需复核：${entry.dataQualityWarnings.join('；')}`
      : null

  return [
    `素材：${item.primaryMaterialName}`,
    `处理归属：${entry.handlingLabel}`,
    `建议：${entry.actionLabel}`,
    `执行口径：${entry.executionLabel}，${entry.executionNote}`,
    originalAction,
    `素材状态：${item.status || '--'}`,
    `类型/模块：${item.typeName || '--'} / ${item.moduleName || '--'}`,
    `依据：${entry.reason}`,
    warnings,
    `指标：消耗 ${formatRecommendationNumber(item.spend, 0)}，私信留资 ${formatRecommendationNumber(
      item.messageLead,
      0,
    )}，有效留资 ${formatRecommendationNumber(item.validLead, 0)}，初诊到诊 ${formatRecommendationNumber(
      item.firstVisit,
      0,
    )}，ROI ${formatRecommendationNumber(item.roi, 2)}，评分 ${formatRecommendationNumber(
      item.finalScore,
      1,
    )}`,
    related,
    '边界：当前建议仅用于人工核对，不代表系统已执行停投、上线或分派。',
  ]
    .filter(Boolean)
    .join('\n')
}

function buildEntry(
  actionKind: RecommendationActionKind,
  item: MaterialRecommendationItem,
  relatedItem: MaterialRecommendationItem | undefined,
  relatedActionKind: RecommendationActionKind | undefined,
  index: number,
): MaterialRecommendationQueueEntry {
  const reason = buildReason(item)
  const sourceActionKind = resolveDecisionActionKind(item.decisionAction)
  const hasActionConflict = Boolean(sourceActionKind && sourceActionKind !== actionKind)
  const dataQualityWarnings = buildDataQualityWarnings(item)
  const needsReview = hasActionConflict || dataQualityWarnings.length > 0
  const riskLevel = buildRiskLevel(hasActionConflict, dataQualityWarnings)
  const reasonTags = buildReasonTags(actionKind, item)
  const qualityTags = buildQualityTags(hasActionConflict, dataQualityWarnings, Boolean(relatedItem))
  const executionCopy = buildExecutionCopy(actionKind, hasActionConflict, dataQualityWarnings)
  const riskItems = buildRiskItems(actionKind, item, hasActionConflict)
  const handlingLabel = buildHandlingLabel(actionKind, sourceActionKind, riskLevel)
  const confidenceLabel = buildConfidenceLabel(item, Boolean(relatedItem))
  const reviewBadges = [
    needsReview ? '需复核' : null,
    hasActionConflict ? '动作冲突' : null,
    dataQualityWarnings.length > 0 ? '链路异常' : null,
  ].filter(Boolean) as string[]
  const reviewSummary = buildReviewSummary(hasActionConflict, dataQualityWarnings)
  const baseEntry = {
    id: `${actionKind}:${item.canonicalMaterialName || item.primaryMaterialName || 'material'}:${index}`,
    actionKind,
    actionLabel: getActionLabel(actionKind),
    ...executionCopy,
    handlingLabel,
    item,
    relatedItem,
    relatedActionKind,
    reason,
    conclusion: item.decisionConclusion?.trim() || reason,
    metaText: buildMetaText(item),
    quickMetrics: buildQuickMetrics(actionKind, item, needsReview, hasActionConflict, riskLevel),
    listMetrics: buildListMetrics(item, reasonTags),
    evidenceMetrics: buildEvidenceMetrics(item),
    chainMetrics: buildChainMetrics(item),
    chainSteps: buildChainSteps(item),
    primaryJudgementMetrics: buildPrimaryJudgementMetrics(
      actionKind,
      item,
      riskLevel,
      hasActionConflict,
      dataQualityWarnings,
    ),
    profileItems: buildProfileItems(item),
    executionSteps: buildExecutionSteps(actionKind, riskLevel),
    resolutionRules: buildResolutionRules(actionKind, riskLevel),
    reviewPoints: buildReviewPoints(
      actionKind,
      item,
      relatedItem,
      relatedActionKind,
      hasActionConflict,
    ),
    reviewSummary,
    decisionFacts: buildDecisionFacts(actionKind, item, needsReview),
    riskItems,
    reasonTags,
    qualityTags,
    reviewBadges,
    dataQualityWarnings,
    sortScore: buildSortScore(actionKind, item, Boolean(relatedItem), needsReview),
    confidenceLabel,
    sourceActionKind,
    hasActionConflict,
    needsReview,
    riskLevel,
  }

  return {
    ...baseEntry,
    copyText: buildCopyText(baseEntry),
  }
}

export function buildRecommendationEntries(data: MaterialRecommendationsResponse) {
  const stopByName = new Map(
    data.stopSuggestions.map((item) => [item.canonicalMaterialName, item]),
  )
  const retryByName = new Map(
    data.retrySuggestions.map((item) => [item.canonicalMaterialName, item]),
  )

  const stopEntries = data.stopSuggestions.map((item, index) => {
    const relatedItem = retryByName.get(item.canonicalMaterialName)
    return buildEntry('stop', item, relatedItem, relatedItem ? 'retry' : undefined, index)
  })
  const retryEntries = data.retrySuggestions.map((item, index) => {
    const relatedItem = stopByName.get(item.canonicalMaterialName)
    return buildEntry('retry', item, relatedItem, relatedItem ? 'stop' : undefined, index)
  })

  const sortedStopEntries = [...stopEntries].sort((first, second) => {
    const spendDelta = toNumber(second.item.spend) - toNumber(first.item.spend)
    if (spendDelta !== 0) {
      return spendDelta
    }

    return second.sortScore - first.sortScore
  })

  const sortedRetryEntries = [...retryEntries].sort(
    (first, second) => second.sortScore - first.sortScore,
  )

  return [...sortedStopEntries, ...sortedRetryEntries]
}
