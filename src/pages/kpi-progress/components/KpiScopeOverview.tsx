import type { KpiProgressItem, KpiProgressPayload } from '../types'
import { dedupeScopedMetricItems } from '../utils/dedupe'
import { formatKpiRate } from '../utils/format'

interface KpiScopeOverviewProps {
  title: string
  subtitle?: string
  payloads: KpiProgressPayload[]
  scopeKind: 'type' | 'module'
  activeValue: string
  onSelect: (value: string) => void
  layout?: 'default' | 'sidebar' | 'list'
}

function hasConfiguredTarget(
  item: KpiProgressItem,
): item is KpiProgressItem & { targetValue: number } {
  return item.targetValue !== null && item.targetValue !== undefined
}

function buildScopeSummary(payload: KpiProgressPayload) {
  const items = dedupeScopedMetricItems(
    payload.items,
    payload.selectedType,
    payload.selectedModule,
  )
  const configuredItems = items.filter(hasConfiguredTarget)
  const achievedCount = configuredItems.filter(
    (item) => item.completionRate !== null && item.completionRate >= 1,
  ).length
  const completionValues = configuredItems
    .map((item) => item.completionRate)
    .filter((value): value is number => value !== null && value !== undefined)
  const averageCompletionRate = completionValues.length > 0
    ? completionValues.reduce((sum, value) => sum + value, 0) / completionValues.length
    : null

  return {
    configuredCount: configuredItems.length,
    achievedCount,
    averageCompletionRate,
  }
}

function getScopeValue(payload: KpiProgressPayload, scopeKind: 'type' | 'module') {
  return scopeKind === 'type' ? payload.selectedType : payload.selectedModule
}

function getScopeLabel(payload: KpiProgressPayload, scopeKind: 'type' | 'module') {
  const value = getScopeValue(payload, scopeKind)
  if (value === 'all') {
    return scopeKind === 'type' ? '全部类型' : '全部模块'
  }
  return value
}

function renderStatusText(configuredCount: number, layout: 'default' | 'sidebar' | 'list') {
  if (configuredCount === 0) {
    return layout === 'default' ? '待配置目标' : '待配置'
  }
  return layout === 'default' ? '可查看明细' : '可编辑'
}

export default function KpiScopeOverview({
  title,
  subtitle,
  payloads,
  scopeKind,
  activeValue,
  onSelect,
  layout = 'default',
}: KpiScopeOverviewProps) {
  if (payloads.length === 0) {
    return null
  }

  const useListLayout = layout === 'sidebar' || layout === 'list'

  return (
    <div className={`kpi-progress-overview-group kpi-progress-overview-group--${layout}`}>
      <div className="kpi-progress-overview__header">
        <div>
          <h3 className="kpi-progress-overview__title">{title}</h3>
          {subtitle ? (
            <p className="kpi-progress-overview__subtitle">{subtitle}</p>
          ) : null}
        </div>
      </div>

      <div
        className={`kpi-progress-overview__rail ${
          useListLayout ? `kpi-progress-overview__rail--${layout}` : ''
        }`}
      >
        {payloads.map((payload) => {
          const scopeValue = getScopeValue(payload, scopeKind)
          const summary = buildScopeSummary(payload)
          const active = scopeValue === activeValue
          const progressPercent = Math.max(
            0,
            Math.min((summary.averageCompletionRate ?? 0) * 100, 100),
          )

          if (useListLayout) {
            return (
              <button
                key={`${scopeKind}:${payload.selectedType}:${payload.selectedModule}`}
                type="button"
                className={`kpi-progress-overview__list-item ${active ? 'is-active' : ''}`}
                onClick={() => onSelect(scopeValue)}
              >
                <div className="kpi-progress-overview__list-main">
                  <span className="kpi-progress-overview__list-title">
                    {getScopeLabel(payload, scopeKind)}
                  </span>
                  <span className="kpi-progress-overview__list-subtitle">
                    平均完成率 {formatKpiRate(summary.averageCompletionRate)}
                  </span>
                </div>

                <div className="kpi-progress-overview__list-side">
                  <span className="kpi-progress-overview__list-count">
                    {summary.configuredCount > 0
                      ? `${summary.achievedCount}/${summary.configuredCount}`
                      : '未配置'}
                  </span>
                  <span className="kpi-progress-overview__list-status">
                    {renderStatusText(summary.configuredCount, layout)}
                  </span>
                </div>

                <div className="kpi-progress-overview__list-track">
                  <div
                    className="kpi-progress-overview__list-bar"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </button>
            )
          }

          return (
            <button
              key={`${scopeKind}:${payload.selectedType}:${payload.selectedModule}`}
              type="button"
              className={`kpi-progress-overview__card ${active ? 'is-active' : ''}`}
              onClick={() => onSelect(scopeValue)}
            >
              <div className="kpi-progress-overview__card-top">
                <span className="kpi-progress-overview__label">
                  {getScopeLabel(payload, scopeKind)}
                </span>
                <span className="kpi-progress-overview__hint">
                  {summary.configuredCount > 0 ? `${summary.achievedCount}/${summary.configuredCount}` : '未配置'}
                </span>
              </div>

              <div className="kpi-progress-overview__metrics">
                <div>
                  <span className="kpi-progress-overview__stat-label">平均完成率</span>
                  <strong className="kpi-progress-overview__stat-value">
                    {formatKpiRate(summary.averageCompletionRate)}
                  </strong>
                </div>
                <div>
                  <span className="kpi-progress-overview__stat-label">当前状态</span>
                  <strong className="kpi-progress-overview__stat-mini">
                    {renderStatusText(summary.configuredCount, layout)}
                  </strong>
                </div>
              </div>

              <div className="kpi-progress-overview__track">
                <div
                  className="kpi-progress-overview__bar"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
