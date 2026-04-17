import type React from 'react'
import DashboardMetricPicker from './DashboardMetricPicker'
import {
  dashboardFormatPageDiffValue,
  dashboardFormatPageMetricValue,
  dashboardFormatRate,
  dashboardGetMetricOption,
  dashboardGetTrendClassName,
  dashboardIsPageCompactCurrencyMetric,
} from '../utils/dashboardMetric'
import type {
  DashboardDetailRowGroup,
  DashboardDetailTypeBlock,
  DashboardMetricKey,
} from '../types'

interface DashboardDetailSectionProps {
  blocks: DashboardDetailTypeBlock[]
  selectedMetrics: DashboardMetricKey[]
  expandedTypeKey: string | null
  onMetricsChange: (metrics: DashboardMetricKey[]) => void
  onToggleType: (typeKey: string) => void
}

type DashboardRowKind = 'current' | 'compare' | 'diff' | 'diffRate'

const DETAIL_PERIOD_LABELS: Record<DashboardRowKind, string> = {
  current: '\u5f53\u524d\u5468\u671f',
  compare: '\u5bf9\u6bd4\u5468\u671f',
  diff: '\u5dee\u503c',
  diffRate: '\u73af\u6bd4',
}

const DETAIL_ROW_ORDER: Array<{
  key: DashboardRowKind
  label: string
}> = [
  { key: 'current', label: DETAIL_PERIOD_LABELS.current },
  { key: 'compare', label: DETAIL_PERIOD_LABELS.compare },
  { key: 'diff', label: DETAIL_PERIOD_LABELS.diff },
  { key: 'diffRate', label: DETAIL_PERIOD_LABELS.diffRate },
]

function isZeroValue(value: number) {
  return Math.abs(value) < 0.000001
}

function formatMetricCell(
  metricKey: DashboardMetricKey,
  value: number,
  rowKind: DashboardRowKind,
) {
  if (rowKind === 'diff') {
    return {
      text: dashboardFormatPageDiffValue(metricKey, value),
      className: `${dashboardGetTrendClassName(value)} ${
        dashboardIsPageCompactCurrencyMetric(metricKey)
          ? 'dashboard-page__table-cell-value--amount'
          : ''
      }`.trim(),
    }
  }

  if (rowKind === 'diffRate') {
    return {
      text: dashboardFormatRate(value, { digits: 0 }),
      className: dashboardGetTrendClassName(value),
    }
  }

  return {
    text: dashboardFormatPageMetricValue(metricKey, value),
    className: dashboardIsPageCompactCurrencyMetric(metricKey)
      ? 'dashboard-page__table-cell-value--amount'
      : '',
  }
}

function renderGroupAnchor(
  label: string,
  options: {
    level: 'type' | 'module'
    isExpanded?: boolean
    isInteractive: boolean
    onClick?: () => void
  },
) {
  const anchorState = options.isInteractive
    ? options.isExpanded
      ? 'expanded'
      : 'collapsed'
    : 'static'
  const anchorClassName = `dashboard-page__group-anchor dashboard-page__group-anchor--${options.level} ${
    options.isInteractive
      ? 'dashboard-page__group-anchor--button dashboard-page__group-anchor--interactive'
      : 'dashboard-page__group-anchor--static'
  }`
  const arrowClassName = `dashboard-page__group-anchor-arrow ${
    options.isExpanded ? 'dashboard-page__group-anchor-arrow--open' : ''
  } ${options.isInteractive ? '' : 'dashboard-page__group-anchor-arrow--static'}`

  const content = (
    <>
      <span aria-hidden="true" className={arrowClassName} />
      <span className="dashboard-page__group-anchor-text">{label}</span>
    </>
  )

  if (options.isInteractive) {
    return (
      <button
        type="button"
        aria-expanded={options.isExpanded ?? false}
        className={anchorClassName}
        data-state={anchorState}
        onClick={options.onClick}
      >
        {content}
      </button>
    )
  }

  return (
    <div className={anchorClassName} data-state={anchorState}>
      {content}
    </div>
  )
}

function renderRowGroup(
  rowGroup: DashboardDetailRowGroup,
  rowLabel: string,
  rowKeyPrefix: string,
  isModuleRow: boolean,
  selectedMetrics: DashboardMetricKey[],
  groupAnchorOptions: {
    isExpanded?: boolean
    isInteractive: boolean
    onClick?: () => void
  },
) {
  const rowConfig = DETAIL_ROW_ORDER.map((row) => ({
    ...row,
    data: rowGroup[row.key],
  }))
  const groupLevel = isModuleRow ? 'module' : 'type'
  const groupMetricCount = rowConfig.length * selectedMetrics.length
  const groupZeroCount = rowConfig.reduce(
    (count, row) =>
      count + selectedMetrics.filter((metricKey) => isZeroValue(row.data[metricKey] ?? 0)).length,
    0,
  )
  const isMostlyZeroGroup = groupMetricCount > 0 && groupZeroCount / groupMetricCount >= 0.7
  const rowBaseClassName = `dashboard-page__table-row ${
    isModuleRow ? 'dashboard-page__table-row--module' : 'dashboard-page__table-row--summary'
  }`
  const groupCellClassName = `dashboard-page__sticky-cell ${
    isModuleRow ? 'dashboard-page__sticky-cell--module' : 'dashboard-page__sticky-cell--type'
  } dashboard-page__sticky-cell--group dashboard-page__sticky-cell--group-${groupLevel} ${
    groupAnchorOptions.isInteractive ? 'dashboard-page__sticky-cell--expandable' : ''
  }`

  return (
    <tbody
      key={`${rowKeyPrefix}-group`}
      className={`dashboard-page__table-group ${
        isModuleRow ? 'dashboard-page__table-group--module' : 'dashboard-page__table-group--summary'
      } dashboard-page__table-group--${groupLevel} ${
        isMostlyZeroGroup ? 'dashboard-page__table-group--mostly-zero' : ''
      }`}
    >
      {rowConfig.map((row, index) => (
        <tr
          key={`${rowKeyPrefix}-${row.key}`}
          data-row-kind={row.key}
          className={`${rowBaseClassName} dashboard-page__table-row--${row.key} ${
            index === 0 ? 'dashboard-page__table-row--group-first' : ''
          } ${
            selectedMetrics.length > 0 &&
            selectedMetrics.filter((metricKey) => isZeroValue(row.data[metricKey] ?? 0)).length /
              selectedMetrics.length >=
              0.7
              ? 'dashboard-page__table-row--mostly-zero'
              : ''
          }`}
        >
          {index === 0 ? (
            <td rowSpan={rowConfig.length} className={groupCellClassName}>
              {renderGroupAnchor(rowLabel, { ...groupAnchorOptions, level: groupLevel })}
            </td>
          ) : null}

          <td
            className={`dashboard-page__sticky-sub-cell dashboard-page__sticky-sub-cell--${row.key}`}
          >
            <span className={`dashboard-page__period-tag dashboard-page__period-tag--${row.key}`}>
              {row.label}
            </span>
          </td>

          {selectedMetrics.map((metricKey) => {
            const value = row.data[metricKey] ?? 0
            const cell = formatMetricCell(metricKey, value, row.key)
            const isZero = isZeroValue(value)

            return (
              <td
                key={`${rowKeyPrefix}-${row.key}-${metricKey}`}
                className={`dashboard-page__table-cell dashboard-page__table-cell--${row.key} ${
                  isZero ? 'dashboard-page__table-cell--zero' : ''
                }`}
              >
                <span
                  className={`dashboard-page__table-cell-value dashboard-page__table-cell-value--${row.key} ${
                    cell.className
                  } ${
                    isZero ? 'dashboard-page__table-cell-value--zero' : ''
                  }`.trim()}
                >
                  {cell.text}
                </span>
              </td>
            )
          })}
        </tr>
      ))}
    </tbody>
  )
}

function DashboardDetailSection({
  blocks,
  selectedMetrics,
  expandedTypeKey,
  onMetricsChange,
  onToggleType,
}: DashboardDetailSectionProps) {
  return (
    <section className="dashboard-page__section dashboard-page__section--detail">
      <div className="dashboard-page__section-head dashboard-page__section-head--detail">
        <div className="dashboard-page__section-heading-wrap">
          <h2 className="dashboard-page__section-title">{'\u660e\u7ec6\u5206\u6790'}</h2>
        </div>

        <div className="dashboard-page__toolbar dashboard-page__toolbar--detail">
          <DashboardMetricPicker
            title={'\u660e\u7ec6\u6307\u6807\u7b5b\u9009'}
            selectedMetrics={selectedMetrics}
            onConfirm={onMetricsChange}
          />
        </div>
      </div>

      <div className="dashboard-page__detail-surface">
        <div className="dashboard-page__table-scroll">
          <table className="dashboard-page__table dashboard-page__table--detail-report">
            <thead className="dashboard-page__table-head-wrap">
              <tr className="dashboard-page__table-head-row">
                <th className="dashboard-page__sticky-head">
                  {'\u7c7b\u578b / \u6a21\u5757'}
                </th>
                <th className="dashboard-page__sticky-sub-head">{'\u5468\u671f'}</th>
                {selectedMetrics.map((metricKey) => (
                  <th
                    key={metricKey}
                    className="dashboard-page__table-head dashboard-page__table-head--metric"
                  >
                    {dashboardGetMetricOption(metricKey).label}
                  </th>
                ))}
              </tr>
            </thead>

            {blocks.map((block) => {
              const expanded = expandedTypeKey === block.typeKey

              return (
                <FragmentWrapper key={block.typeKey}>
                  {renderRowGroup(
                    block.summary,
                    block.typeName,
                    `${block.typeKey}-summary`,
                    false,
                    selectedMetrics,
                    {
                      isExpanded: expanded,
                      isInteractive: true,
                      onClick: () => onToggleType(block.typeKey),
                    },
                  )}

                  {expanded
                    ? block.modules.map((module) =>
                        renderRowGroup(
                          module.data,
                          module.moduleName,
                          `${block.typeKey}-${module.moduleKey}`,
                          true,
                          selectedMetrics,
                          { isInteractive: false },
                        ),
                      )
                    : null}
                </FragmentWrapper>
              )
            })}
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
