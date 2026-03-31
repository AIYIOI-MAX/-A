import type React from 'react'
import DashboardMetricPicker from './DashboardMetricPicker'
import { dashboardFormatMetricValue } from '../utils/dashboardMetric'
import type {
  DashboardComparePeriodState,
  DashboardDetailRowGroup,
  DashboardDetailTypeBlock,
  DashboardMetricKey,
} from '../types'
import { dashboardGetMetricOption } from '../utils/dashboardMetric'

interface DashboardDetailSectionProps {
  blocks: DashboardDetailTypeBlock[]
  selectedMetrics: DashboardMetricKey[]
  comparePeriod: DashboardComparePeriodState
  expandedTypeKey: string | null
  onMetricsChange: (metrics: DashboardMetricKey[]) => void
  onComparePeriodChange: (value: DashboardComparePeriodState) => void
  onToggleType: (typeKey: string) => void
}

function DashboardDetailSection({
  blocks,
  selectedMetrics,
  comparePeriod,
  expandedTypeKey,
  onMetricsChange,
  onComparePeriodChange,
  onToggleType,
}: DashboardDetailSectionProps) {
  function renderRows(
    rowGroup: DashboardDetailRowGroup,
    rowLabelPrefix: string,
    rowKeyPrefix: string,
  ) {
    const rowConfig = [
      { key: 'current', label: '当前周期', data: rowGroup.current },
      { key: 'compare', label: '对比周期', data: rowGroup.compare },
      { key: 'diff', label: '差值', data: rowGroup.diff },
      { key: 'diffRate', label: '环比%', data: rowGroup.diffRate },
    ] as const

    const isModuleRow = rowLabelPrefix.startsWith('└')

    return rowConfig.map((row) => (
      <tr
        key={`${rowKeyPrefix}-${row.key}`}
        className={`dashboard-page__table-row ${
          isModuleRow ? 'dashboard-page__table-row--module' : ''
        } ${row.key === 'current' ? 'dashboard-page__table-row--subgroup-start' : ''}`}
      >
        <td className="dashboard-page__sticky-cell">
          <span
            className={
              isModuleRow
                ? 'dashboard-page__table-label dashboard-page__table-label--module'
                : 'dashboard-page__table-label'
            }
          >
            {rowLabelPrefix}
          </span>
        </td>

        <td className="dashboard-page__sticky-sub-cell">
          <span className={`dashboard-page__period-tag dashboard-page__period-tag--${row.key}`}>
            {row.label}
          </span>
        </td>

        {selectedMetrics.map((metricKey) => (
          <td
            key={`${rowKeyPrefix}-${row.key}-${metricKey}`}
            className="dashboard-page__table-cell"
          >
            {dashboardFormatMetricValue(metricKey, row.data[metricKey] ?? 0)}
          </td>
        ))}
      </tr>
    ))
  }

  return (
    <section className="dashboard-page__section dashboard-page__section--detail">
      <div className="dashboard-page__section-head dashboard-page__section-head--detail">
        <div className="dashboard-page__section-heading-wrap">
          <h2 className="dashboard-page__section-title">明细分析</h2>
        </div>

        <div className="dashboard-page__toolbar dashboard-page__toolbar--detail">
          <select
            className="dashboard-page__select dashboard-page__select--toolbar"
            value={comparePeriod.mode}
            onChange={(event) =>
              onComparePeriodChange({
                ...comparePeriod,
                mode: event.target.value as DashboardComparePeriodState['mode'],
              })
            }
          >
            <option value="month">按月份</option>
            <option value="custom">自定义区间</option>
          </select>

          {comparePeriod.mode === 'month' ? (
            <input
              type="month"
              className="dashboard-page__input dashboard-page__input--toolbar"
              value={comparePeriod.monthValue}
              onChange={(event) =>
                onComparePeriodChange({
                  ...comparePeriod,
                  monthValue: event.target.value,
                })
              }
            />
          ) : (
            <>
              <input
                type="date"
                className="dashboard-page__input dashboard-page__input--toolbar"
                value={comparePeriod.customStartDate}
                onChange={(event) =>
                  onComparePeriodChange({
                    ...comparePeriod,
                    customStartDate: event.target.value,
                  })
                }
              />
              <input
                type="date"
                className="dashboard-page__input dashboard-page__input--toolbar"
                value={comparePeriod.customEndDate}
                min={comparePeriod.customStartDate}
                onChange={(event) =>
                  onComparePeriodChange({
                    ...comparePeriod,
                    customEndDate: event.target.value,
                  })
                }
              />
            </>
          )}

          <DashboardMetricPicker
            title="指标筛选"
            selectedMetrics={selectedMetrics}
            onConfirm={onMetricsChange}
          />
        </div>
      </div>

      <div className="dashboard-page__detail-surface">
        <div className="dashboard-page__table-scroll">
          <table className="dashboard-page__table">
            <thead>
              <tr>
                <th className="dashboard-page__sticky-head">类型 / 模块</th>
                <th className="dashboard-page__sticky-sub-head">周期</th>
                {selectedMetrics.map((metricKey) => (
                  <th key={metricKey} className="dashboard-page__table-head">
                    {dashboardGetMetricOption(metricKey).label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {blocks.map((block) => {
                const expanded = expandedTypeKey === block.typeKey

                return (
                  <FragmentWrapper key={block.typeKey}>
                    <tr className="dashboard-page__table-row dashboard-page__table-row--summary dashboard-page__table-row--group-start">
                      <td className="dashboard-page__sticky-cell">
                        <button
                          type="button"
                          className="dashboard-page__type-toggle"
                          onClick={() => onToggleType(block.typeKey)}
                        >
                          <span
                            className={`dashboard-page__arrow ${
                              expanded ? 'dashboard-page__arrow--open' : ''
                            }`}
                          >
                            ▸
                          </span>
                          <span>{block.typeName}</span>
                        </button>
                      </td>

                      <td className="dashboard-page__sticky-sub-cell">
                        <span className="dashboard-page__period-tag dashboard-page__period-tag--current">
                          当前周期
                        </span>
                      </td>

                      {selectedMetrics.map((metricKey) => (
                        <td
                          key={`${block.typeKey}-summary-current-${metricKey}`}
                          className="dashboard-page__table-cell"
                        >
                          {dashboardFormatMetricValue(
                            metricKey,
                            block.summary.current[metricKey] ?? 0,
                          )}
                        </td>
                      ))}
                    </tr>

                    {[
                      {
                        label: '对比周期',
                        data: block.summary.compare,
                        key: 'compare',
                      },
                      {
                        label: '差值',
                        data: block.summary.diff,
                        key: 'diff',
                      },
                      {
                        label: '环比%',
                        data: block.summary.diffRate,
                        key: 'diffRate',
                      },
                    ].map((rowItem) => (
                      <tr
                        key={`${block.typeKey}-summary-${rowItem.key}`}
                        className="dashboard-page__table-row dashboard-page__table-row--summary"
                      >
                        <td className="dashboard-page__sticky-cell">
                          <span className="dashboard-page__table-label dashboard-page__table-label--muted">
                            {block.typeName}
                          </span>
                        </td>

                        <td className="dashboard-page__sticky-sub-cell">
                          <span
                            className={`dashboard-page__period-tag dashboard-page__period-tag--${rowItem.key}`}
                          >
                            {rowItem.label}
                          </span>
                        </td>

                        {selectedMetrics.map((metricKey) => (
                          <td
                            key={`${block.typeKey}-summary-${rowItem.key}-${metricKey}`}
                            className="dashboard-page__table-cell"
                          >
                            {dashboardFormatMetricValue(
                              metricKey,
                              rowItem.data[metricKey] ?? 0,
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}

                    {expanded
                      ? block.modules.flatMap((module) =>
                          renderRows(
                            module.data,
                            `└ ${module.moduleName}`,
                            `${block.typeKey}-${module.moduleKey}`,
                          ),
                        )
                      : null}
                  </FragmentWrapper>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

function FragmentWrapper({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

export default DashboardDetailSection