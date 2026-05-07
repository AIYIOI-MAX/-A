import type { KpiMetricView, KpiProgressItem, KpiProgressPayload } from '../types'
import { dedupeScopedMetricItems } from '../utils/dedupe'
import { formatKpiNumber } from '../utils/format'
import {
  buildDeviationValue,
  buildExpectedTarget,
  buildProgressRate,
  hasConfiguredTarget,
} from '../utils/progress'

interface KpiProgressTableProps {
  payload: KpiProgressPayload
  title?: string
  active?: boolean
  onActivate?: () => void
  embedded?: boolean
  metricView?: KpiMetricView
}

function formatSmartNumber(
  value: number | null | undefined,
  metricKey?: string,
) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  const digits = metricKey === 'roi' ? 1 : 0
  return formatKpiNumber(value, digits)
}

function formatCardRate(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return `${Math.round(value * 100)}%`
}

function getStatusText(item: KpiProgressItem, payload: KpiProgressPayload) {
  if (!hasConfiguredTarget(item)) {
    return '未配置'
  }

  const progressRate = buildProgressRate(item, payload)
  if (progressRate === null || progressRate === undefined) {
    return '暂无数据'
  }
  if (progressRate >= 1) {
    return '已达成'
  }
  if (progressRate >= 0.8) {
    return '进行中'
  }
  return '待改善'
}

function getStatusClassName(item: KpiProgressItem, payload: KpiProgressPayload) {
  const progressRate = buildProgressRate(item, payload)

  if (!hasConfiguredTarget(item) || progressRate === null || progressRate === undefined) {
    return 'muted'
  }
  if (progressRate >= 1) {
    return 'good'
  }
  if (progressRate >= 0.8) {
    return 'watch'
  }
  return 'risk'
}

function getDeviationText(item: KpiProgressItem, payload: KpiProgressPayload) {
  if (!hasConfiguredTarget(item)) {
    return '请先配置'
  }

  const deviationValue = buildDeviationValue(item, payload)
  if (deviationValue === null) {
    return '--'
  }

  if (deviationValue > 0) {
    return `+${formatSmartNumber(deviationValue, item.metricKey)}`
  }
  if (deviationValue < 0) {
    return `-${formatSmartNumber(Math.abs(deviationValue), item.metricKey)}`
  }
  return '0'
}

function buildSummary(items: KpiProgressItem[], payload: KpiProgressPayload) {
  const configuredItems = items.filter(hasConfiguredTarget)
  const progressRates = configuredItems
    .map((item) => buildProgressRate(item, payload))
    .filter((value): value is number => value !== null && value !== undefined)
  const achievedCount = progressRates.filter((value) => value >= 1).length
  const averageCompletionRate = progressRates.length
    ? progressRates.reduce((sum, value) => sum + value, 0) / progressRates.length
    : null

  return {
    targetCount: configuredItems.length,
    achievedCount,
    averageCompletionRate,
  }
}

function getSortBucket(item: KpiProgressItem, payload: KpiProgressPayload) {
  if (!hasConfiguredTarget(item)) {
    return 0
  }

  const progressRate = buildProgressRate(item, payload)
  if (progressRate === null || progressRate === undefined || progressRate < 0.8) {
    return 1
  }
  if (progressRate < 1) {
    return 2
  }
  return 3
}

function matchesMetricView(
  item: KpiProgressItem,
  payload: KpiProgressPayload,
  metricView: KpiMetricView,
) {
  if (metricView === 'all') {
    return true
  }
  if (metricView === 'unconfigured') {
    return !hasConfiguredTarget(item)
  }

  if (!hasConfiguredTarget(item)) {
    return false
  }

  const progressRate = buildProgressRate(item, payload)
  return progressRate === null || progressRate === undefined || progressRate < 0.8
}

export default function KpiProgressTable({
  payload,
  title = '当前范围 KPI 完成情况',
  active = false,
  onActivate,
  embedded = false,
  metricView = 'all',
}: KpiProgressTableProps) {
  const metricOrder = new Map(
    payload.metricOptions.map((option, index) => [option.value, index]),
  )

  const allItems = dedupeScopedMetricItems(
    payload.items,
    payload.selectedType,
    payload.selectedModule,
  )
  const items = allItems
    .filter((item) => matchesMetricView(item, payload, metricView))
    .sort((left, right) => {
      const bucketDiff = getSortBucket(left, payload) - getSortBucket(right, payload)
      if (bucketDiff !== 0) {
        return bucketDiff
      }
      return (
        (metricOrder.get(left.metricKey) ?? Number.MAX_SAFE_INTEGER)
        - (metricOrder.get(right.metricKey) ?? Number.MAX_SAFE_INTEGER)
      )
    })
  const summary = buildSummary(items, payload)

  return (
    <section
      className={`kpi-progress-panel ${
        active ? 'kpi-progress-panel--active' : ''
      } ${embedded ? 'kpi-progress-panel--embedded' : ''}`}
    >
      <div className="kpi-progress-panel__header">
        <div>
          {onActivate ? (
            <button
              type="button"
              className="kpi-progress-panel__heading-button"
              onClick={onActivate}
            >
              <h2 className="kpi-progress-panel__title">{title}</h2>
            </button>
          ) : (
            <h2 className="kpi-progress-panel__title">{title}</h2>
          )}
        </div>
        <div className="kpi-progress-summary">
          <span>已达成 {summary.achievedCount} / {summary.targetCount}</span>
          <span>平均进度 {formatCardRate(summary.averageCompletionRate)}</span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="kpi-progress-table-empty">当前视图下暂无 KPI 指标。</div>
      ) : (
        <div className="kpi-progress-card-grid">
          {items.map((item) => {
          const configured = hasConfiguredTarget(item)
          const expectedTarget = buildExpectedTarget(item, payload)
          const progressRate = buildProgressRate(item, payload)
          const progressPercent = Math.max(
            0,
            Math.min((progressRate ?? 0) * 100, 100),
          )
          const statusClassName = getStatusClassName(item, payload)

            return (
              <article
                key={item.metricKey}
                className={`kpi-progress-card kpi-progress-card--${statusClassName} ${
                  configured ? '' : 'kpi-progress-card--unconfigured'
                }`}
              >
                <div className="kpi-progress-card__header">
                  <h3 className="kpi-progress-card__title">{item.metricLabel}</h3>
                  <span
                    className={`kpi-progress-card__status kpi-progress-card__status--${statusClassName}`}
                  >
                    {getStatusText(item, payload)}
                  </span>
                </div>

                <div className="kpi-progress-card__body">
                  <div className="kpi-progress-card__actual-block">
                    <span className="kpi-progress-card__metric-label">已完成</span>
                    <div className="kpi-progress-card__actual">
                      {formatSmartNumber(item.actualValue, item.metricKey)}
                    </div>
                  </div>

                  <div className="kpi-progress-card__metrics-grid">
                    <div className="kpi-progress-card__metric-item">
                      <span className="kpi-progress-card__metric-label">目标</span>
                      <strong>
                        {configured ? formatSmartNumber(item.targetValue, item.metricKey) : '--'}
                      </strong>
                    </div>
                    <div className="kpi-progress-card__metric-item">
                      <span className="kpi-progress-card__metric-label">应完成</span>
                      <strong>{formatSmartNumber(expectedTarget, item.metricKey)}</strong>
                    </div>
                    <div className="kpi-progress-card__metric-item">
                      <span className="kpi-progress-card__metric-label">达成率</span>
                      <strong>{formatCardRate(progressRate)}</strong>
                    </div>
                    <div className="kpi-progress-card__metric-item">
                      <span className="kpi-progress-card__metric-label">偏差</span>
                      <strong>{getDeviationText(item, payload)}</strong>
                    </div>
                  </div>
                </div>

                <div className="kpi-progress-card__track">
                  <div
                    className={`kpi-progress-card__bar kpi-progress-card__bar--${statusClassName}`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
