import { Fragment, useMemo, useState } from 'react'
import type { MetricScheme } from '../../overview/utils/metricSchemeStorage'
import { MATERIAL_LIBRARY_METRIC_OPTIONS } from '../constants'
import { emptyMetricSnapshot, formatInteger, formatMetricValue } from '../utils/format'
import type {
  MaterialLibraryMetricKey,
  MaterialLibraryMetricSnapshot,
  MaterialLibraryModuleNode,
  MaterialLibraryTypeNode,
} from '../types'
import MaterialLibraryMetricSelector from './MaterialLibraryMetricSelector'

interface MaterialLibraryTableProps {
  modules: MaterialLibraryModuleNode[]
  totalRows: number
  monthWindow: string[]
  visibleMetricKeys: MaterialLibraryMetricKey[]
  defaultMetricScheme: MetricScheme<MaterialLibraryMetricKey>
  customMetricSchemes: MetricScheme<MaterialLibraryMetricKey>[]
  activeMetricSchemeId: string
  activeMetricSchemeName: string
  activeMetricSchemeSource: MetricScheme<MaterialLibraryMetricKey>['source']
  expandedModuleKeys: Set<string>
  onToggleModule: (moduleKey: string) => void
  onApplyMetricScheme: (schemeId: string) => void
  onApplyTemporaryMetricScheme: (metricKeys: MaterialLibraryMetricKey[]) => void
  onCreateMetricScheme: (name: string, metricKeys: MaterialLibraryMetricKey[]) => string | null
  onOverwriteMetricScheme: (
    schemeId: string,
    name: string,
    metricKeys: MaterialLibraryMetricKey[],
  ) => string | null
  onDeleteMetricScheme: (schemeId: string) => string | null
  onOpenTypeDrawer: (typeNodeKey: string) => void
}

const MATERIAL_LIBRARY_TABLE_LAYOUT = {
  nameWidth: 286,
  countWidth: 84,
  metricWidth: 104,
} as const

const EMPHASIS_METRIC_KEYS = new Set<MaterialLibraryMetricKey>([
  'spend',
  'messageLead',
  'totalRevenue',
  'roi',
])

function isEmphasisMetric(metricKey: MaterialLibraryMetricKey) {
  return EMPHASIS_METRIC_KEYS.has(metricKey)
}

function getMainTableWidth(metricCount: number) {
  return MATERIAL_LIBRARY_TABLE_LAYOUT.nameWidth
    + MATERIAL_LIBRARY_TABLE_LAYOUT.countWidth
    + (metricCount * MATERIAL_LIBRARY_TABLE_LAYOUT.metricWidth)
}

function renderMainColumnGroup(metricKeys: MaterialLibraryMetricKey[]) {
  return (
    <colgroup>
      <col style={{ width: `${MATERIAL_LIBRARY_TABLE_LAYOUT.nameWidth}px` }} />
      <col style={{ width: `${MATERIAL_LIBRARY_TABLE_LAYOUT.countWidth}px` }} />
      {metricKeys.map((metricKey) => (
        <col
          key={metricKey}
          style={{ width: `${MATERIAL_LIBRARY_TABLE_LAYOUT.metricWidth}px` }}
        />
      ))}
    </colgroup>
  )
}

function renderMonthlyColumnGroup(metricKeys: MaterialLibraryMetricKey[]) {
  return (
    <colgroup>
      <col style={{ width: `${MATERIAL_LIBRARY_TABLE_LAYOUT.nameWidth}px` }} />
      <col style={{ width: `${MATERIAL_LIBRARY_TABLE_LAYOUT.countWidth}px` }} />
      {metricKeys.map((metricKey) => (
        <col
          key={metricKey}
          style={{ width: `${MATERIAL_LIBRARY_TABLE_LAYOUT.metricWidth}px` }}
        />
      ))}
    </colgroup>
  )
}

function getMetricOption(metricKey: MaterialLibraryMetricKey) {
  return MATERIAL_LIBRARY_METRIC_OPTIONS.find((item) => item.key === metricKey)
    ?? MATERIAL_LIBRARY_METRIC_OPTIONS[0]
}

function renderMetricCells(
  summary: MaterialLibraryMetricSnapshot,
  metricKeys: MaterialLibraryMetricKey[],
) {
  return metricKeys.map((metricKey) => {
    const option = getMetricOption(metricKey)
    return (
      <td
        key={metricKey}
        className={[
          'material-library-table__metric',
          'is-right',
          isEmphasisMetric(metricKey) ? 'is-emphasis' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {formatMetricValue(summary[metricKey], option.type)}
      </td>
    )
  })
}

function buildMonthlyMetricsMap(typeNode: MaterialLibraryTypeNode) {
  return new Map(
    typeNode.monthlyMetrics.map((item) => [item.month, item.metrics] as const),
  )
}

function toMonthKey(value: string | null | undefined) {
  if (!value) {
    return ''
  }

  return value.slice(0, 7)
}

function countNewMaterialVideos(typeNode: MaterialLibraryTypeNode, month: string) {
  return typeNode.videos.reduce((count, video) => (
    toMonthKey(video.firstOnlineDate) === month ? count + 1 : count
  ), 0)
}

function formatMonthlyRowLabel(value: string) {
  if (!value || value.length < 7) {
    return '--'
  }

  const [year, month] = value.split('-')
  return `${year.slice(2)}年${month.padStart(2, '0')}月`
}

function renderMonthlyDetail(
  typeNode: MaterialLibraryTypeNode,
  metricKeys: MaterialLibraryMetricKey[],
  monthWindow: string[],
) {
  const monthlyMap = buildMonthlyMetricsMap(typeNode)
  const months = monthWindow.length > 0
    ? monthWindow
    : typeNode.monthlyMetrics.map((item) => item.month)
  const sortedMonths = [...months].sort((left, right) => right.localeCompare(left))

  if (sortedMonths.length === 0) {
    return (
      <div className="material-library-monthly-panel__empty">
        当前统计区间内没有月度数据。
      </div>
    )
  }

  return (
    <div className="material-library-monthly-panel">
      <div className="material-library-monthly-panel__table-wrap">
        <table
          className="material-library-monthly-table"
          style={{ minWidth: `${getMainTableWidth(metricKeys.length)}px` }}
        >
          {renderMonthlyColumnGroup(metricKeys)}
          <tbody>
            {sortedMonths.map((month) => {
              const snapshot = monthlyMap.get(month) ?? emptyMetricSnapshot()
              const monthlyNewMaterialCount = countNewMaterialVideos(typeNode, month)

              return (
                <tr
                  key={`${typeNode.key}-${month}`}
                  className="material-library-monthly-table__row"
                >
                  <td className="material-library-monthly-table__month">
                    <span className="material-library-monthly-table__month-text">
                      {formatMonthlyRowLabel(month)}
                    </span>
                  </td>
                  <td className="material-library-monthly-table__new-count is-right">
                    {formatInteger(monthlyNewMaterialCount)}
                  </td>
                  {metricKeys.map((metricKey) => {
                    const option = getMetricOption(metricKey)
                    return (
                      <td
                        key={metricKey}
                        className={[
                          'is-right',
                          isEmphasisMetric(metricKey) ? 'is-emphasis' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {formatMetricValue(snapshot[metricKey], option.type)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function MaterialLibraryTable({
  modules,
  totalRows,
  monthWindow,
  visibleMetricKeys,
  defaultMetricScheme: defaultScheme,
  customMetricSchemes: customSchemes,
  activeMetricSchemeId,
  activeMetricSchemeName,
  activeMetricSchemeSource,
  expandedModuleKeys,
  onToggleModule,
  onApplyMetricScheme,
  onApplyTemporaryMetricScheme,
  onCreateMetricScheme,
  onOverwriteMetricScheme,
  onDeleteMetricScheme,
  onOpenTypeDrawer,
}: MaterialLibraryTableProps) {
  const [expandedTypeKeyState, setExpandedTypeKey] = useState<string | null>(null)
  const expandedTypeKey = useMemo(() => {
    if (!expandedTypeKeyState) {
      return null
    }

    const exists = modules.some((moduleNode) =>
      moduleNode.types.some((typeNode) => typeNode.key === expandedTypeKeyState),
    )

    return exists ? expandedTypeKeyState : null
  }, [expandedTypeKeyState, modules])

  function toggleTypeMonthly(typeNodeKey: string) {
    setExpandedTypeKey((current) => (current === typeNodeKey ? null : typeNodeKey))
  }

  const totalColumnCount = visibleMetricKeys.length + 2

  return (
    <section className="material-library-panel material-library-panel--materials">
      <div className="material-library-panel__header material-library-panel__header--materials">
        <div className="material-library-panel__header-main material-library-panel__header-main--compact">
          <h2 className="material-library-panel__title">模块类型汇总</h2>
        </div>

        <div className="material-library-table__header-actions">
          <span className="material-library-table__count">
            共 {formatInteger(totalRows)} 条素材
          </span>
          <MaterialLibraryMetricSelector
            defaultScheme={defaultScheme}
            customSchemes={customSchemes}
            activeSchemeId={activeMetricSchemeId}
            activeSchemeName={activeMetricSchemeName}
            activeSchemeSource={activeMetricSchemeSource}
            selectedMetricKeys={visibleMetricKeys}
            onApplyMetricScheme={onApplyMetricScheme}
            onApplyTemporaryMetricScheme={onApplyTemporaryMetricScheme}
            onCreateMetricScheme={onCreateMetricScheme}
            onOverwriteMetricScheme={onOverwriteMetricScheme}
            onDeleteMetricScheme={onDeleteMetricScheme}
          />
        </div>
      </div>

      <div className="material-library-panel__body material-library-panel__body--materials">
        <div className="material-library-table-wrap material-library-table-wrap--materials">
          <table
            className="material-library-table"
            style={{ minWidth: `${getMainTableWidth(visibleMetricKeys.length)}px` }}
          >
            {renderMainColumnGroup(visibleMetricKeys)}
            <thead>
              <tr>
                <th className="material-library-table__name">模块 / 类型</th>
                <th className="is-right">素材数</th>
                {visibleMetricKeys.map((metricKey) => {
                  const option = getMetricOption(metricKey)
                  return (
                    <th
                      key={metricKey}
                      className={[
                        'is-right',
                        isEmphasisMetric(metricKey) ? 'is-emphasis' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {option.label}
                    </th>
                  )
                })}
              </tr>
            </thead>

            <tbody>
              {modules.map((moduleNode) => {
                const moduleExpanded = expandedModuleKeys.has(moduleNode.key)

                return (
                  <Fragment key={moduleNode.key}>
                    <tr className="material-library-table__row is-module">
                      <td className="material-library-table__name material-library-table__name-cell is-module">
                        <div className="material-library-table__name-content">
                          <button
                            type="button"
                            className="material-library-table__expander"
                            onClick={() => onToggleModule(moduleNode.key)}
                            aria-label={moduleExpanded ? '收起模块' : '展开模块'}
                          >
                            {moduleExpanded ? '-' : '+'}
                          </button>
                          <div className="material-library-table__content">
                            <strong className="material-library-table__name-label is-module">
                              {moduleNode.moduleName}
                            </strong>
                          </div>
                        </div>
                      </td>
                      <td className="is-right">{formatInteger(moduleNode.videoCount)}</td>
                      {renderMetricCells(moduleNode.summary, visibleMetricKeys)}
                    </tr>

                    {moduleExpanded
                      ? moduleNode.types.map((typeNode) => {
                          const typeExpanded = expandedTypeKey === typeNode.key

                          return (
                            <Fragment key={typeNode.key}>
                              <tr
                                className={[
                                  'material-library-table__row',
                                  'is-type',
                                  typeExpanded ? 'is-expanded' : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                              >
                                <td className="material-library-table__name material-library-table__name-cell is-type">
                                  <div className="material-library-table__name-content">
                                    <button
                                      type="button"
                                      className="material-library-table__expander material-library-table__expander--type"
                                      onClick={() => toggleTypeMonthly(typeNode.key)}
                                      aria-label={typeExpanded ? '收起月度明细' : '展开月度明细'}
                                    >
                                      {typeExpanded ? '-' : '+'}
                                    </button>
                                    <div className="material-library-table__content">
                                      <div className="material-library-table__type-shell">
                                        <button
                                          type="button"
                                          className="material-library-link-button material-library-table__type-link"
                                          onClick={() => onOpenTypeDrawer(typeNode.key)}
                                        >
                                          {typeNode.typeName}
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="is-right">{formatInteger(typeNode.videoCount)}</td>
                                {renderMetricCells(typeNode.summary, visibleMetricKeys)}
                              </tr>

                              {typeExpanded ? (
                                <tr className="material-library-table__detail-row">
                                  <td colSpan={totalColumnCount}>
                                    {renderMonthlyDetail(typeNode, visibleMetricKeys, monthWindow)}
                                  </td>
                                </tr>
                              ) : null}
                            </Fragment>
                          )
                        })
                      : null}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
