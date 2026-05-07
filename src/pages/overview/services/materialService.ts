import { ALL_FILTER_VALUE } from '../constants'
import { buildApiUrl } from '../../../shared/api/runtime'
import type {
  OverviewApiResponse,
  OverviewFilterTypeOption,
  OverviewDeliveryMonitoring,
  OverviewDeliveryMonitoringPlanDetail,
  OverviewDeliveryMonitoringPlanDetailItem,
  OverviewDeliveryMonitoringPlanDetailSummary,
  OverviewDeliveryMonitoringTrendPoint,
  OverviewFilters,
  OverviewHistoricalComparison,
  OverviewHistoricalComparisonItem,
  OverviewHistoricalSummary,
  OverviewMaterialDiagnosis,
  OverviewMaterialDetail,
  OverviewMaterialIdDetail,
  OverviewMaterialRecord,
  OverviewMetricSnapshot,
  OverviewScoreBreakdownItem,
  OverviewTrendPoint,
} from '../types'

type OverviewErrorPayload<T> = OverviewApiResponse<T> & {
  errorCode?: string
  details?: Record<string, unknown> | null
}

class OverviewRequestError extends Error {
  errorCode?: string
  details?: Record<string, unknown> | null
  statusCode?: number
  technicalMessage?: string

  constructor(
    message: string,
    options: {
      errorCode?: string
      details?: Record<string, unknown> | null
      statusCode?: number
      technicalMessage?: string
    } = {},
  ) {
    super(message)
    this.name = 'OverviewRequestError'
    this.errorCode = options.errorCode
    this.details = options.details
    this.statusCode = options.statusCode
    this.technicalMessage = options.technicalMessage
  }
}

const OVERVIEW_USER_ERROR_MESSAGES: Record<string, string> = {
  DATABASE_URL_NOT_CONFIGURED: '当前服务暂时不可用，请联系管理员检查数据源配置。',
  DATABASE_CONNECTION_FAILED: '当前服务暂时不可用，请联系管理员检查数据源。',
  MISSING_OVERVIEW_READ_MODELS: '页面数据尚未准备完成，请先构建页面成品表。',
  OVERVIEW_SQL_QUERY_FAILED: '当前数据加载失败，请稍后重试。',
  OVERVIEW_MATERIAL_NOT_FOUND: '当前素材暂无可用详情数据，请确认筛选条件后重试。',
}

function resolveOverviewUserErrorMessage(
  errorCode: string | undefined,
  fallbackMessage: string,
) {
  if (errorCode && OVERVIEW_USER_ERROR_MESSAGES[errorCode]) {
    return OVERVIEW_USER_ERROR_MESSAGES[errorCode]
  }

  return fallbackMessage
}

function buildOverviewRequestError<T>(
  url: string,
  response: Response | null,
  payload: OverviewErrorPayload<T> | null,
  fallbackMessage: string,
  technicalMessage: string,
) {
  const errorCode = payload?.errorCode
  const userMessage = resolveOverviewUserErrorMessage(errorCode, fallbackMessage)

  console.error('[overview] request failed', {
    url,
    status: response?.status ?? null,
    errorCode: errorCode ?? null,
    message: technicalMessage,
    details: payload?.details ?? null,
  })

  return new OverviewRequestError(userMessage, {
    errorCode,
    details: payload?.details,
    statusCode: response?.status,
    technicalMessage,
  })
}

function normalizeOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? numericValue : null
}

function normalizeMetricSnapshot(
  value: OverviewMetricSnapshot | null | undefined,
): OverviewMetricSnapshot {
  return {
    spend: normalizeOptionalNumber(value?.spend),
    impressions: normalizeOptionalNumber(value?.impressions),
    clicks: normalizeOptionalNumber(value?.clicks),
    cpm: normalizeOptionalNumber(value?.cpm),
    threeSecondRate: normalizeOptionalNumber(value?.threeSecondRate),
    ctr: normalizeOptionalNumber(value?.ctr),
    conversionRate: normalizeOptionalNumber(value?.conversionRate),
    messageLead: normalizeOptionalNumber(value?.messageLead),
    validLead: normalizeOptionalNumber(value?.validLead),
    newCustomerVisit: normalizeOptionalNumber(value?.newCustomerVisit),
    newCustomerDeal: normalizeOptionalNumber(value?.newCustomerDeal),
    newCustomerRevenue: normalizeOptionalNumber(value?.newCustomerRevenue),
    roi: normalizeOptionalNumber(value?.roi),
  }
}

function normalizeTrendPoint(point: OverviewTrendPoint): OverviewTrendPoint {
  return {
    date: point.date ?? '',
    spend: normalizeOptionalNumber(point.spend),
    threeSecondRate: normalizeOptionalNumber(point.threeSecondRate),
    ctr: normalizeOptionalNumber(point.ctr),
    conversionRate: normalizeOptionalNumber(point.conversionRate),
    messageLead: normalizeOptionalNumber(point.messageLead),
    newCustomerDeal: normalizeOptionalNumber(point.newCustomerDeal),
    roi: normalizeOptionalNumber(point.roi),
  }
}

function normalizeDeliveryMonitoringTrendPoint(
  point: OverviewDeliveryMonitoringTrendPoint,
): OverviewDeliveryMonitoringTrendPoint {
  const normalizedMetrics = normalizeHistoricalSummary(
    point as unknown as OverviewHistoricalSummary,
  )

  return {
    date: point.date ?? '',
    ...normalizedMetrics,
    costPerMessageLead: normalizeOptionalNumber(point.costPerMessageLead),
  }
}

function normalizeDeliveryMonitoring(
  monitoring: OverviewDeliveryMonitoring | null | undefined,
): OverviewDeliveryMonitoring {
  const trend = Array.isArray(monitoring?.trend)
    ? monitoring.trend.map((item) => normalizeDeliveryMonitoringTrendPoint(item))
    : []
  const maxLookbackDays = normalizeOptionalNumber(monitoring?.maxLookbackDays)

  return {
    firstDeliveryDate: monitoring?.firstDeliveryDate ?? null,
    latestDeliveryDate: monitoring?.latestDeliveryDate ?? null,
    currentRoundStartDate: monitoring?.currentRoundStartDate ?? null,
    defaultDays: Number(monitoring?.defaultDays ?? 7),
    maxLookbackDays: maxLookbackDays ?? trend.length,
    trend,
  }
}

function normalizeDeliveryMonitoringPlanDetailSummary(
  summary: OverviewDeliveryMonitoringPlanDetailSummary | null | undefined,
): OverviewDeliveryMonitoringPlanDetailSummary {
  return {
    spend: normalizeOptionalNumber(summary?.spend),
    previousSpend: normalizeOptionalNumber(summary?.previousSpend),
    spendChange: normalizeOptionalNumber(summary?.spendChange),
    spendChangeRate: normalizeOptionalNumber(summary?.spendChangeRate),
    planCount: Number(summary?.planCount ?? 0),
    activePlanCount: Number(summary?.activePlanCount ?? 0),
    inactivePlanCount: Number(summary?.inactivePlanCount ?? 0),
  }
}

function normalizeDeliveryMonitoringPlanDetailItem(
  item: OverviewDeliveryMonitoringPlanDetailItem,
): OverviewDeliveryMonitoringPlanDetailItem {
  const spend = normalizeOptionalNumber(item.spend)
  const messageLead = normalizeOptionalNumber(item.messageLead)
  const newLead = normalizeOptionalNumber(item.newLead)
  const oldLead = normalizeOptionalNumber(item.oldLead)
  const invalidLead = normalizeOptionalNumber(item.invalidLead)
  const validLead = normalizeOptionalNumber(item.validLead)
  const hasSpend = typeof item.hasSpend === 'boolean' ? item.hasSpend : (spend ?? 0) > 0

  return {
    planId: item.planId ?? '',
    planName: item.planName ?? '',
    hasSpend,
    spend,
    impressions: normalizeOptionalNumber(item.impressions),
    cpm: normalizeOptionalNumber(item.cpm),
    ctr: normalizeOptionalNumber(item.ctr),
    messageEntry: normalizeOptionalNumber(item.messageEntry),
    messageOpen: normalizeOptionalNumber(item.messageOpen),
    messageLead,
    newLead,
    oldLead,
    invalidLead,
    validLead,
    costPerOpen: normalizeOptionalNumber(item.costPerOpen),
    costPerMessageLead: normalizeOptionalNumber(item.costPerMessageLead),
    costPerValidLead: normalizeOptionalNumber(item.costPerValidLead),
  }
}

function normalizeDeliveryMonitoringPlanDetail(
  detail: OverviewDeliveryMonitoringPlanDetail,
): OverviewDeliveryMonitoringPlanDetail {
  return {
    date: detail.date ?? '',
    summary: normalizeDeliveryMonitoringPlanDetailSummary(detail.summary),
    plans: Array.isArray(detail.plans)
      ? detail.plans.map((item) => normalizeDeliveryMonitoringPlanDetailItem(item))
      : [],
  }
}

function normalizeMaterialIdDetail(
  detail: OverviewMaterialIdDetail,
): OverviewMaterialIdDetail {
  return {
    materialId: detail.materialId ?? '',
    spend: normalizeOptionalNumber(detail.spend),
    impressions: normalizeOptionalNumber(detail.impressions),
    clicks: normalizeOptionalNumber(detail.clicks),
    cpm: normalizeOptionalNumber(detail.cpm),
    threeSecondRate: normalizeOptionalNumber(detail.threeSecondRate),
    ctr: normalizeOptionalNumber(detail.ctr),
    conversionRate: normalizeOptionalNumber(detail.conversionRate),
    messageLead: normalizeOptionalNumber(detail.messageLead),
    validLead: normalizeOptionalNumber(detail.validLead),
    duplicateLead: normalizeOptionalNumber(detail.duplicateLead),
    invalidLead: normalizeOptionalNumber(detail.invalidLead),
    profileCreate: normalizeOptionalNumber(detail.profileCreate),
    newCustomerVisit: normalizeOptionalNumber(detail.newCustomerVisit),
    newCustomerDeal: normalizeOptionalNumber(detail.newCustomerDeal),
    newCustomerRevenue: normalizeOptionalNumber(detail.newCustomerRevenue),
    roi: normalizeOptionalNumber(detail.roi),
  }
}

function normalizeScoreBreakdownItem(
  item: OverviewScoreBreakdownItem,
): OverviewScoreBreakdownItem {
  return {
    metricKey: item.metricKey ?? '',
    label: item.label ?? '',
    value: Number(item.value ?? 0),
    formattedValue: item.formattedValue ?? '--',
    score: Number(item.score ?? 0),
    weight: Number(item.weight ?? 0),
    weightedScore: Number(item.weightedScore ?? 0),
    weightedGap: Number(item.weightedGap ?? 0),
    direction: item.direction === 'negative' ? 'negative' : 'positive',
    threshold60: Number(item.threshold60 ?? 0),
    threshold80: Number(item.threshold80 ?? 0),
    threshold100: Number(item.threshold100 ?? 0),
    format: item.format ?? 'decimal',
  }
}

function normalizeHistoricalSummary(
  summary: OverviewHistoricalSummary | null | undefined,
): OverviewHistoricalSummary {
  return {
    spend: normalizeOptionalNumber(summary?.spend),
    impressions: normalizeOptionalNumber(summary?.impressions),
    clicks: normalizeOptionalNumber(summary?.clicks),
    fans: normalizeOptionalNumber(summary?.fans),
    cpm: normalizeOptionalNumber(summary?.cpm),
    ctr: normalizeOptionalNumber(summary?.ctr),
    clickCost: normalizeOptionalNumber(summary?.clickCost),
    costPerFan: normalizeOptionalNumber(summary?.costPerFan),
    conversionRate: normalizeOptionalNumber(summary?.conversionRate),
    play3s: normalizeOptionalNumber(summary?.play3s),
    threeSecondRate: normalizeOptionalNumber(summary?.threeSecondRate),
    play5s: normalizeOptionalNumber(summary?.play5s),
    fiveSecondRate: normalizeOptionalNumber(summary?.fiveSecondRate),
    play50Percent: normalizeOptionalNumber(summary?.play50Percent),
    play50Rate: normalizeOptionalNumber(summary?.play50Rate),
    completedPlay: normalizeOptionalNumber(summary?.completedPlay),
    completePlayRate: normalizeOptionalNumber(summary?.completePlayRate),
    messageEntry: normalizeOptionalNumber(summary?.messageEntry),
    messageOpen: normalizeOptionalNumber(summary?.messageOpen),
    messageLead: normalizeOptionalNumber(summary?.messageLead),
    formSubmit: normalizeOptionalNumber(summary?.formSubmit),
    groupBuyingLead: normalizeOptionalNumber(summary?.groupBuyingLead),
    phone400: normalizeOptionalNumber(summary?.phone400),
    orders: normalizeOptionalNumber(summary?.orders),
    entryRate: normalizeOptionalNumber(summary?.entryRate),
    openRate: normalizeOptionalNumber(summary?.openRate),
    leadRate: normalizeOptionalNumber(summary?.leadRate),
    costPerEntry: normalizeOptionalNumber(summary?.costPerEntry),
    costPerOpen: normalizeOptionalNumber(summary?.costPerOpen),
    costPerPhone: normalizeOptionalNumber(summary?.costPerPhone),
    totalLead: normalizeOptionalNumber(summary?.totalLead),
    newLead: normalizeOptionalNumber(summary?.newLead),
    validLead: normalizeOptionalNumber(summary?.validLead),
    duplicateLead: normalizeOptionalNumber(summary?.duplicateLead),
    invalidLead: normalizeOptionalNumber(summary?.invalidLead),
    validRate: normalizeOptionalNumber(summary?.validRate),
    duplicateRate: normalizeOptionalNumber(summary?.duplicateRate),
    invalidRate: normalizeOptionalNumber(summary?.invalidRate),
    profileCreate: normalizeOptionalNumber(summary?.profileCreate),
    profileRate: normalizeOptionalNumber(summary?.profileRate),
    addV: normalizeOptionalNumber(summary?.addV),
    addVRate: normalizeOptionalNumber(summary?.addVRate),
    firstVisit: normalizeOptionalNumber(summary?.firstVisit),
    repeatVisit: normalizeOptionalNumber(summary?.repeatVisit),
    totalVisit: normalizeOptionalNumber(summary?.totalVisit),
    newCustomerVisit: normalizeOptionalNumber(summary?.newCustomerVisit),
    firstDeal: normalizeOptionalNumber(summary?.firstDeal),
    repeatDeal: normalizeOptionalNumber(summary?.repeatDeal),
    totalDeal: normalizeOptionalNumber(summary?.totalDeal),
    newCustomerDeal: normalizeOptionalNumber(summary?.newCustomerDeal),
    firstRevenue: normalizeOptionalNumber(summary?.firstRevenue),
    repeatRevenue: normalizeOptionalNumber(summary?.repeatRevenue),
    totalRevenue: normalizeOptionalNumber(summary?.totalRevenue),
    newCustomerRevenue: normalizeOptionalNumber(summary?.newCustomerRevenue),
    newRevenue: normalizeOptionalNumber(summary?.newRevenue),
    visitRate: normalizeOptionalNumber(summary?.visitRate),
    dealRate: normalizeOptionalNumber(summary?.dealRate),
    firstDealRate: normalizeOptionalNumber(summary?.firstDealRate),
    repeatDealRate: normalizeOptionalNumber(summary?.repeatDealRate),
    newCustomerDealRate: normalizeOptionalNumber(summary?.newCustomerDealRate),
    costPerLead: normalizeOptionalNumber(summary?.costPerLead),
    costPerValidLead: normalizeOptionalNumber(summary?.costPerValidLead),
    profileCost: normalizeOptionalNumber(summary?.profileCost),
    costPerAddV: normalizeOptionalNumber(summary?.costPerAddV),
    costPerVisit: normalizeOptionalNumber(summary?.costPerVisit),
    costPerDeal: normalizeOptionalNumber(summary?.costPerDeal),
    dealUnitPrice: normalizeOptionalNumber(summary?.dealUnitPrice),
    firstUnitPrice: normalizeOptionalNumber(summary?.firstUnitPrice),
    repeatUnitPrice: normalizeOptionalNumber(summary?.repeatUnitPrice),
    newCustomerUnitPrice: normalizeOptionalNumber(summary?.newCustomerUnitPrice),
    roi: normalizeOptionalNumber(summary?.roi),
    actualOnlineDays: normalizeOptionalNumber(summary?.actualOnlineDays),
    historicalPlanCount: normalizeOptionalNumber(summary?.historicalPlanCount),
    materialIdCount: normalizeOptionalNumber(summary?.materialIdCount),
    overallRating: summary?.overallRating ?? '',
    overallReason: summary?.overallReason ?? '',
  }
}

function normalizeHistoricalComparisonItem(
  item: OverviewHistoricalComparisonItem | null | undefined,
): OverviewHistoricalComparisonItem {
  return {
    currentValue: normalizeOptionalNumber(item?.currentValue),
    historicalAverageValue: normalizeOptionalNumber(item?.historicalAverageValue),
    deltaRate: normalizeOptionalNumber(item?.deltaRate),
    status: item?.status ?? 'normal',
  }
}

function normalizeHistoricalComparison(
  comparison: OverviewHistoricalComparison | null | undefined,
): OverviewHistoricalComparison {
  return {
    ctr: normalizeHistoricalComparisonItem(comparison?.ctr),
    conversionRate: normalizeHistoricalComparisonItem(comparison?.conversionRate),
    messageLead: normalizeHistoricalComparisonItem(comparison?.messageLead),
    validLead: normalizeHistoricalComparisonItem(comparison?.validLead),
    newCustomerVisit: normalizeHistoricalComparisonItem(comparison?.newCustomerVisit),
    newCustomerDeal: normalizeHistoricalComparisonItem(comparison?.newCustomerDeal),
    roi: normalizeHistoricalComparisonItem(comparison?.roi),
    overallConclusion: comparison?.overallConclusion ?? '',
  }
}

function normalizeMaterialDiagnosis(
  diagnosis: OverviewMaterialDiagnosis | null | undefined,
): OverviewMaterialDiagnosis {
  return {
    currentBottleneck: diagnosis?.currentBottleneck ?? '',
    currentTrendLabel: diagnosis?.currentTrendLabel ?? '',
    fatigueLabel: diagnosis?.fatigueLabel ?? '',
    frontDiagnosisLabel: diagnosis?.frontDiagnosisLabel ?? '',
    frontDiagnosisText: diagnosis?.frontDiagnosisText ?? '',
    midDiagnosisLabel: diagnosis?.midDiagnosisLabel ?? '',
    midDiagnosisText: diagnosis?.midDiagnosisText ?? '',
    backDiagnosisLabel: diagnosis?.backDiagnosisLabel ?? '',
    backDiagnosisText: diagnosis?.backDiagnosisText ?? '',
    actionSuggestion: diagnosis?.actionSuggestion ?? '',
    actionReason: diagnosis?.actionReason ?? '',
    evidenceList: Array.isArray(diagnosis?.evidenceList)
      ? diagnosis.evidenceList.filter(Boolean)
      : [],
  }
}

function normalizeMaterialRecord(
  record: OverviewMaterialRecord,
): OverviewMaterialRecord {
  const canonicalMaterialName =
    record.canonicalMaterialName ?? record.primaryMaterialName ?? ''

  return {
    canonicalMaterialName,
    primaryMaterialName: record.primaryMaterialName ?? canonicalMaterialName,
    materialIdCount: Number(record.materialIdCount ?? 0),
    typeName: record.typeName ?? null,
    moduleName: record.moduleName ?? null,
    firstOnlineDate: record.firstOnlineDate ?? null,
    lastOnlineDate: record.lastOnlineDate ?? null,
    status: record.status ?? '下线',
    tag: record.tag ?? '稳定',
    tagHoverReason: record.tagHoverReason ?? '',
    decisionAction: record.decisionAction ?? '',
    decisionConclusion: record.decisionConclusion ?? '',
    evaluationStage: record.evaluationStage ?? '冷启动',
    frontlineScore: Number(record.frontlineScore ?? 0),
    scaleScore: Number(record.scaleScore ?? 0),
    finalScore:
      record.finalScore === null || record.finalScore === undefined
        ? null
        : Number(record.finalScore),
    spend: normalizeOptionalNumber(record.spend),
    impressions: normalizeOptionalNumber(record.impressions),
    messageEntry: normalizeOptionalNumber(record.messageEntry),
    totalLead: normalizeOptionalNumber(record.totalLead),
    newLead: normalizeOptionalNumber(record.newLead),
    addV: normalizeOptionalNumber(record.addV),
    firstVisit: normalizeOptionalNumber(record.firstVisit),
    firstDeal: normalizeOptionalNumber(record.firstDeal),
    firstRevenue: normalizeOptionalNumber(record.firstRevenue),
    repeatVisit: normalizeOptionalNumber(record.repeatVisit),
    repeatDeal: normalizeOptionalNumber(record.repeatDeal),
    repeatRevenue: normalizeOptionalNumber(record.repeatRevenue),
    newRevenue: normalizeOptionalNumber(record.newRevenue),
    dealUnitPrice: normalizeOptionalNumber(record.dealUnitPrice),
    play5s: normalizeOptionalNumber(record.play5s),
    play50Percent: normalizeOptionalNumber(record.play50Percent),
    completePlayRate: normalizeOptionalNumber(record.completePlayRate),
    cpm: normalizeOptionalNumber(record.cpm),
    clickCost: normalizeOptionalNumber(record.clickCost),
    costPerLead: normalizeOptionalNumber(record.costPerLead),
    costPerValidLead: normalizeOptionalNumber(record.costPerValidLead),
    profileCost: normalizeOptionalNumber(record.profileCost),
    costPerAddV: normalizeOptionalNumber(record.costPerAddV),
    costPerVisit: normalizeOptionalNumber(record.costPerVisit),
    costPerDeal: normalizeOptionalNumber(record.costPerDeal),
    threeSecondRate: normalizeOptionalNumber(record.threeSecondRate),
    ctr: normalizeOptionalNumber(record.ctr),
    conversionRate: normalizeOptionalNumber(record.conversionRate),
    entryRate: normalizeOptionalNumber(record.entryRate),
    openRate: normalizeOptionalNumber(record.openRate),
    leadRate: normalizeOptionalNumber(record.leadRate),
    invalidRate: normalizeOptionalNumber(record.invalidRate),
    validRate: normalizeOptionalNumber(record.validRate),
    addVRate: normalizeOptionalNumber(record.addVRate),
    duplicateRate: normalizeOptionalNumber(record.duplicateRate),
    visitRate: normalizeOptionalNumber(record.visitRate),
    dealRate: normalizeOptionalNumber(record.dealRate),
    messageOpen: normalizeOptionalNumber(record.messageOpen),
    messageLead: normalizeOptionalNumber(record.messageLead),
    validLead: normalizeOptionalNumber(record.validLead),
    duplicateLead: normalizeOptionalNumber(record.duplicateLead),
    invalidLead: normalizeOptionalNumber(record.invalidLead),
    profileCreate: normalizeOptionalNumber(record.profileCreate),
    newCustomerVisit: normalizeOptionalNumber(record.newCustomerVisit),
    newCustomerDeal: normalizeOptionalNumber(record.newCustomerDeal),
    newCustomerRevenue: normalizeOptionalNumber(record.newCustomerRevenue),
    roi: normalizeOptionalNumber(record.roi),
  }
}

function normalizeMaterialDetail(
  detail: OverviewMaterialDetail,
): OverviewMaterialDetail {
  const baseRecord = normalizeMaterialRecord(detail)

  return {
    ...baseRecord,
    manualType:
      typeof detail.manualType === 'string' && detail.manualType.trim()
        ? detail.manualType.trim()
        : null,
    copywriterName:
      typeof detail.copywriterName === 'string' && detail.copywriterName.trim()
        ? detail.copywriterName.trim()
        : null,
    editorName:
      typeof detail.editorName === 'string' && detail.editorName.trim()
        ? detail.editorName.trim()
        : null,
    actualOnlineDays: Number(detail.actualOnlineDays ?? 0),
    historicalPlanCount: Number(detail.historicalPlanCount ?? 0),
    historicalMaterialIdCount: Number(
      detail.historicalMaterialIdCount ?? detail.materialIdCount ?? 0,
    ),
    historicalSummary: normalizeHistoricalSummary(detail.historicalSummary),
    deliveryMonitoring: normalizeDeliveryMonitoring(detail.deliveryMonitoring),
    historicalComparison: normalizeHistoricalComparison(detail.historicalComparison),
    diagnosis: normalizeMaterialDiagnosis(detail.diagnosis),
    statusReason: detail.statusReason ?? '',
    tagReasonSummary: detail.tagReasonSummary ?? '',
    tagReasonDetails: Array.isArray(detail.tagReasonDetails)
      ? detail.tagReasonDetails.filter(Boolean)
      : [],
    resultReasonDetails: Array.isArray(detail.resultReasonDetails)
      ? detail.resultReasonDetails.filter(Boolean)
      : [],
    causeReasonDetails: Array.isArray(detail.causeReasonDetails)
      ? detail.causeReasonDetails.filter(Boolean)
      : [],
    diagnosisSummary: detail.diagnosisSummary ?? '',
    scoreSummary: detail.scoreSummary ?? '',
    scoreRuleNotes: Array.isArray(detail.scoreRuleNotes)
      ? detail.scoreRuleNotes.filter(Boolean)
      : [],
    scoreBreakdown: Array.isArray(detail.scoreBreakdown)
      ? detail.scoreBreakdown.map((item) => normalizeScoreBreakdownItem(item))
      : [],
    frontlineScoreBreakdown: Array.isArray(detail.frontlineScoreBreakdown)
      ? detail.frontlineScoreBreakdown.map((item) => normalizeScoreBreakdownItem(item))
      : [],
    scaleScoreBreakdown: Array.isArray(detail.scaleScoreBreakdown)
      ? detail.scaleScoreBreakdown.map((item) => normalizeScoreBreakdownItem(item))
      : [],
    scoreHighlights: Array.isArray(detail.scoreHighlights)
      ? detail.scoreHighlights.map((item) => normalizeScoreBreakdownItem(item))
      : [],
    scoreRisks: Array.isArray(detail.scoreRisks)
      ? detail.scoreRisks.map((item) => normalizeScoreBreakdownItem(item))
      : [],
    offlineWindowEvaluationStage: detail.offlineWindowEvaluationStage ?? '冷启动',
    offlineWindowFinalScore:
      detail.offlineWindowFinalScore === null || detail.offlineWindowFinalScore === undefined
        ? null
        : Number(detail.offlineWindowFinalScore),
    offlineWindowScoreSummary: detail.offlineWindowScoreSummary ?? '',
    offlineWindowScoreRuleNotes: Array.isArray(detail.offlineWindowScoreRuleNotes)
      ? detail.offlineWindowScoreRuleNotes.filter(Boolean)
      : [],
    offlineWindowScoreBreakdown: Array.isArray(detail.offlineWindowScoreBreakdown)
      ? detail.offlineWindowScoreBreakdown.map((item) => normalizeScoreBreakdownItem(item))
      : [],
    offlineWindowDays: Number(detail.offlineWindowDays ?? 0),
    comparison: {
      recent3: normalizeMetricSnapshot(detail.comparison?.recent3),
      previous3: normalizeMetricSnapshot(detail.comparison?.previous3),
    },
    trend: Array.isArray(detail.trend)
      ? detail.trend.map((item) => normalizeTrendPoint(item))
      : [],
    materialIdDetails: Array.isArray(detail.materialIdDetails)
      ? detail.materialIdDetails.map((item) => normalizeMaterialIdDetail(item))
      : [],
  }
}

function buildOverviewUrl(
  path: string,
  params: Record<string, string | undefined>,
) {
  return buildApiUrl(path, params)
}

async function requestOverviewApi<T>(url: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(url)
  } catch (error) {
    const technicalMessage =
      error instanceof Error ? error.message : 'unknown overview network error'
    throw buildOverviewRequestError(
      url,
      null,
      null,
      '当前服务暂时不可用，请稍后重试。',
      technicalMessage,
    )
  }

  const contentType = response.headers.get('content-type') ?? ''
  const payload = (await response.json().catch(() => null)) as OverviewErrorPayload<T> | null

  if (!response.ok || !payload || payload.code !== 0) {
    if (!payload && contentType.includes('text/html')) {
      throw buildOverviewRequestError(
        url,
        response,
        null,
        '当前服务连接异常，请联系管理员检查 Overview 接口配置。',
        `overview api misrouted to html page: ${url}`,
      )
    }

    const technicalMessage =
      payload?.message?.trim()
      || `${response.status} ${response.statusText}`.trim()
      || 'unknown overview api error'
    const fallbackMessage =
      payload?.errorCode === 'OVERVIEW_QUERY_ERROR' && payload?.message
        ? payload.message
        : response.status >= 500
          ? '当前数据加载失败，请稍后重试。'
          : response.status === 404
            ? '当前页面数据暂不可用，请稍后重试。'
            : '素材数据加载失败，请稍后重试。'

    throw buildOverviewRequestError(
      url,
      response,
      payload,
      fallbackMessage,
      technicalMessage,
    )
  }

  if (payload.data === null) {
    throw buildOverviewRequestError(
      url,
      response,
      payload,
      '当前页面数据暂不可用，请稍后重试。',
      payload.message?.trim() || 'overview api returned null data',
    )
  }

  return payload.data
}

export async function fetchOverviewMaterials(
  filters: Pick<
    OverviewFilters,
    'startDate' | 'endDate' | 'judgmentDate' | 'selectedType' | 'selectedModule' | 'keyword'
  >,
): Promise<OverviewMaterialRecord[]> {
  const url = buildOverviewUrl('/api/overview/materials', {
    startDate: filters.startDate,
    endDate: filters.endDate,
    judgmentDate: filters.judgmentDate,
    selectedType: filters.selectedType || ALL_FILTER_VALUE,
    selectedModule: filters.selectedModule || ALL_FILTER_VALUE,
    keyword: filters.keyword.trim() || undefined,
  })
  const data = await requestOverviewApi<OverviewMaterialRecord[]>(url)

  return Array.isArray(data)
    ? data.map((item) => normalizeMaterialRecord(item))
    : []
}

export async function fetchOverviewFilterOptions(
  filters: Pick<OverviewFilters, 'startDate' | 'endDate'>,
): Promise<OverviewFilterTypeOption[]> {
  const data = await requestOverviewApi<{
    typeOptions?: Array<{
      value?: string
      label?: string
      modules?: Array<{ value?: string; label?: string }>
    }>
  }>(
    buildOverviewUrl('/api/dashboard/meta', {
      startDate: filters.startDate,
      endDate: filters.endDate,
    }),
  )

  const rawTypeOptions = Array.isArray(data?.typeOptions) ? data.typeOptions : []

  return rawTypeOptions.map((item) => ({
    value: String(item?.value ?? ALL_FILTER_VALUE),
    label: String(item?.label ?? item?.value ?? ALL_FILTER_VALUE),
    modules: Array.isArray(item?.modules)
      ? item.modules.map((moduleItem) => ({
          value: String(moduleItem?.value ?? ALL_FILTER_VALUE),
          label: String(moduleItem?.label ?? moduleItem?.value ?? ALL_FILTER_VALUE),
        }))
      : [],
  }))
}

export async function fetchOverviewMaterialDetail(
  filters: Pick<
    OverviewFilters,
    'startDate' | 'endDate' | 'judgmentDate' | 'selectedType' | 'selectedModule'
  >,
  canonicalMaterialName: string,
): Promise<OverviewMaterialDetail> {
  const url = buildOverviewUrl('/api/overview/material-detail', {
    startDate: filters.startDate,
    endDate: filters.endDate,
    judgmentDate: filters.judgmentDate,
    canonicalMaterialName: canonicalMaterialName.trim() || undefined,
    selectedType: filters.selectedType || ALL_FILTER_VALUE,
    selectedModule: filters.selectedModule || ALL_FILTER_VALUE,
  })
  const data = await requestOverviewApi<OverviewMaterialDetail>(url)

  return normalizeMaterialDetail(data)
}

export async function fetchOverviewMaterialPlanDetail(
  filters: Pick<
    OverviewFilters,
    'startDate' | 'endDate' | 'judgmentDate' | 'selectedType' | 'selectedModule'
  >,
  canonicalMaterialName: string,
  date: string,
): Promise<OverviewDeliveryMonitoringPlanDetail> {
  const url = buildOverviewUrl('/api/overview/material-plan-detail', {
    startDate: filters.startDate,
    endDate: filters.endDate,
    judgmentDate: filters.judgmentDate,
    canonicalMaterialName: canonicalMaterialName.trim() || undefined,
    date,
    selectedType: filters.selectedType || ALL_FILTER_VALUE,
    selectedModule: filters.selectedModule || ALL_FILTER_VALUE,
  })
  const data = await requestOverviewApi<OverviewDeliveryMonitoringPlanDetail>(url)

  return normalizeDeliveryMonitoringPlanDetail(data)
}
