import {
  getRecommendationEntryKey,
  type MaterialRecommendationQueueEntry,
  type RecommendationActionKind,
} from '../viewModel'
import { formatRecommendationNumber } from '../utils/format'
import '../styles/material-recommendations-live.css'

interface MaterialRecommendationTaskGroup {
  actionKind: RecommendationActionKind
  title: string
  description: string
  primaryActionLabel: string
  totalEntries?: number
  entries: MaterialRecommendationQueueEntry[]
}

interface MaterialRecommendationSectionProps {
  groups: MaterialRecommendationTaskGroup[]
  judgmentDate: string
  handledKeys: Set<string>
  onOpenEntry: (entry: MaterialRecommendationQueueEntry) => void
  onMarkEntry: (entry: MaterialRecommendationQueueEntry) => void
  onCopyEntry: (entry: MaterialRecommendationQueueEntry) => void
}

function toNumber(value: number | null | undefined) {
  return typeof value === 'number' && !Number.isNaN(value) ? value : null
}

function formatMetricCurrency(value: number | null | undefined, digits = 0) {
  const formatted = formatRecommendationNumber(value, digits)
  return formatted === '--' ? formatted : `¥${formatted}`
}

function formatMetricCost(
  numerator: number | null | undefined,
  denominator: number | null | undefined,
  digits = 0,
) {
  const safeNumerator = toNumber(numerator)
  const safeDenominator = toNumber(denominator)

  if (safeNumerator === null || safeDenominator === null || safeDenominator <= 0) {
    return '--'
  }

  return formatMetricCurrency(safeNumerator / safeDenominator, digits)
}

function formatMetricRate(
  numerator: number | null | undefined,
  denominator: number | null | undefined,
  digits = 1,
) {
  const safeNumerator = toNumber(numerator)
  const safeDenominator = toNumber(denominator)

  if (safeNumerator === null || safeDenominator === null || safeDenominator <= 0) {
    return '--'
  }

  return `${formatRecommendationNumber((safeNumerator / safeDenominator) * 100, digits)}%`
}

function buildPrimaryMetrics(item: MaterialRecommendationQueueEntry['item']) {
  return [
    { label: '消耗', value: formatMetricCurrency(item.spend) },
    { label: '开口成本', value: formatMetricCost(item.spend, item.messageOpen) },
    { label: '留资成本', value: formatMetricCost(item.spend, item.messageLead) },
    { label: '留资无效率', value: formatMetricRate(item.invalidLead, item.messageLead) },
    { label: '有效留资成本', value: formatMetricCost(item.spend, item.validLead) },
    { label: '建档成本', value: formatMetricCost(item.spend, item.profileCreate) },
    { label: '上门率', value: formatMetricRate(item.firstVisit, item.profileCreate) },
    { label: '成交率', value: formatMetricRate(item.firstDeal, item.firstVisit) },
    { label: '新客业绩', value: formatMetricCurrency(item.newRevenue) },
    { label: 'ROI', value: formatRecommendationNumber(item.roi, 2) },
  ]
}

function formatMetaDate(value: string | null | undefined) {
  if (!value) {
    return '--'
  }

  return value.slice(0, 10)
}

function formatMetaPlanCount(value: number | null | undefined) {
  return typeof value === 'number' && value > 0
    ? `${formatRecommendationNumber(value, 0)}个`
    : '--'
}

function parseDateValue(value: string | null | undefined) {
  if (!value) {
    return null
  }

  const resolved = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(resolved.getTime()) ? null : resolved
}

function formatRunDays(
  item: MaterialRecommendationQueueEntry['item'],
  judgmentDate: string,
) {
  const startValue = item.currentRoundStartDate || item.firstOnlineDate
  const endValue =
    item.status === '下线'
      ? item.lastOnlineDate || judgmentDate
      : judgmentDate || item.lastOnlineDate || startValue
  const startDate = parseDateValue(startValue)
  const endDate = parseDateValue(endValue)

  if (!startDate || !endDate) {
    return '--'
  }

  const diffDays = Math.floor((endDate.getTime() - startDate.getTime()) / 86400000) + 1
  return `${Math.max(diffDays, 1)}天`
}

export default function MaterialRecommendationSection({
  groups,
  judgmentDate,
  handledKeys,
  onOpenEntry,
  onMarkEntry,
  onCopyEntry,
}: MaterialRecommendationSectionProps) {
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0)

  return (
    <section className="material-recommendations-task-board" aria-label="今日素材待办">
      {total === 0 ? (
        <div className="material-recommendations-empty">当前筛选下暂无素材待办。</div>
      ) : null}

      {groups.map((group) => (
        <section
          key={group.actionKind}
          className={[
            'material-recommendations-panel',
            'material-recommendations-task-group',
            `material-recommendations-task-group--${group.actionKind}`,
          ].join(' ')}
        >
          <div className="material-recommendations-panel__header">
            <div>
              <div className="material-recommendations-panel__eyebrow">今日待办</div>
              <h2 className="material-recommendations-panel__title">{group.title}</h2>
              <p className="material-recommendations-panel__desc">{group.description}</p>
            </div>
            <div className="material-recommendations-panel__count">
              {group.totalEntries ?? group.entries.length} 条
            </div>
          </div>

          {group.entries.length === 0 ? (
            <div className="material-recommendations-empty material-recommendations-empty--compact">
              当前没有命中素材。
            </div>
          ) : (
            <div className="material-recommendations-list material-recommendations-task-list" role="list">
              {group.entries.map((entry) => {
                const { item } = entry
                const rowKey = getRecommendationEntryKey(entry)
                const handled = handledKeys.has(rowKey)
                const primaryMetrics = buildPrimaryMetrics(item)
                const titleMetaItems = [
                  { label: '上线', value: formatMetaDate(item.firstOnlineDate) },
                  {
                    label: '跑量',
                    value: formatRunDays(item, judgmentDate),
                  },
                  { label: '计划', value: formatMetaPlanCount(item.historicalPlanCount) },
                ].filter((meta) => meta.value !== '--')

                return (
                  <article
                    key={rowKey}
                    className={[
                      'material-recommendations-item',
                      'material-recommendations-task-item',
                      `material-recommendations-item--${entry.actionKind}`,
                      handled ? 'is-handled' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    role="listitem"
                    tabIndex={0}
                    onClick={(event) => {
                      if ((event.target as HTMLElement).closest('button')) {
                        return
                      }
                      onOpenEntry(entry)
                    }}
                    onKeyDown={(event) => {
                      if ((event.target as HTMLElement).closest('button')) {
                        return
                      }
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onOpenEntry(entry)
                      }
                    }}
                  >
                    <div className="material-recommendations-task-item__title-row">
                      <div className="material-recommendations-item__main">
                        <strong title={item.primaryMaterialName}>{item.primaryMaterialName}</strong>
                      </div>
                      {titleMetaItems.length > 0 ? (
                        <div className="material-recommendations-task-item__title-meta">
                          {titleMetaItems.map((meta) => (
                            <span key={meta.label}>
                              <em>{meta.label}</em>
                              <strong>{meta.value}</strong>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="material-recommendations-task-item__score" aria-label="素材评分">
                      <strong>{formatRecommendationNumber(item.finalScore, 0)}</strong>
                      <span>评分</span>
                    </div>

                    <div className="material-recommendations-task-item__body">
                      <div className="material-recommendations-task-item__body-content">
                        <div className="material-recommendations-task-item__metrics-area">
                          <div className="material-recommendations-task-item__metric-strip" aria-label="关键指标">
                            {primaryMetrics.map((metric, index) => (
                              <span
                                key={metric.label}
                                className={[
                                  'material-recommendations-task-item__metric-pill',
                                  index === 0 || index === 4 || index === 8 || index === 9
                                    ? 'material-recommendations-task-item__metric-pill--emphasis'
                                    : '',
                                  metric.value === '--'
                                    ? 'material-recommendations-task-item__metric-pill--empty'
                                    : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                              >
                                <em>{metric.label}</em>
                                <strong>{metric.value}</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="material-recommendations-task-item__reserve" aria-hidden="true" />
                      </div>
                    </div>

                    <div className="material-recommendations-task-item__actions">
                      <button
                        type="button"
                        className={[
                          'material-recommendations-primary-button',
                          'material-recommendations-task-item__primary-action',
                          handled ? 'is-done' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={(event) => {
                          event.stopPropagation()
                          onMarkEntry(entry)
                        }}
                      >
                        {handled ? '取消标记' : group.primaryActionLabel}
                      </button>
                      <button
                        type="button"
                        className="material-recommendations-secondary-button"
                        onClick={(event) => {
                          event.stopPropagation()
                          onOpenEntry(entry)
                        }}
                      >
                        查看诊断
                      </button>
                      <button
                        type="button"
                        className="material-recommendations-inline-button material-recommendations-inline-button--static"
                        onClick={(event) => {
                          event.stopPropagation()
                          onCopyEntry(entry)
                        }}
                      >
                        复制
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      ))}
    </section>
  )
}
