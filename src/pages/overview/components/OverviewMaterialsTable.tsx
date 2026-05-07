import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import type {
  MaterialColumnKey,
  OverviewMaterialRecord,
  OverviewMetricKey,
  OverviewMetricScheme,
  OverviewMetricSchemeSource,
  OverviewSortField,
  OverviewSortState,
} from '../types'
import {
  formatDate,
  formatInteger,
  formatScore,
  formatText,
  formatOverviewMetricValue,
} from '../utils/format'
import {
  buildOverviewTableColumns,
  isOverviewMetricKey,
} from '../utils/metricCatalog'
import OverviewMetricSelector from './OverviewMetricSelector'
import OverviewStatusBadge from './OverviewStatusBadge'
import { getStatusTone, getTagTone } from './overviewStatusTone'

type OverviewMaterialsTableProps = {
  materials: OverviewMaterialRecord[]
  totalRows: number
  currentPage: number
  pageCount: number
  pageSize: number
  sortState: OverviewSortState
  selectedMetricKeys: OverviewMetricKey[]
  defaultMetricScheme: OverviewMetricScheme
  customMetricSchemes: OverviewMetricScheme[]
  activeMetricSchemeId: string
  activeMetricSchemeName: string
  activeMetricSchemeSource: OverviewMetricSchemeSource
  selectedCanonicalMaterialName: string | null
  onSelect: (canonicalMaterialName: string) => void
  onSortChange: (field: OverviewSortField) => void
  onPageChange: (page: number) => void
  onApplyMetricScheme: (schemeId: string) => void
  onApplyTemporaryMetricScheme: (metricKeys: OverviewMetricKey[]) => void
  onCreateMetricScheme: (name: string, metricKeys: OverviewMetricKey[]) => string | null
  onOverwriteMetricScheme: (
    schemeId: string,
    name: string,
    metricKeys: OverviewMetricKey[],
  ) => string | null
  onDeleteMetricScheme: (schemeId: string) => string | null
}

function getSortField(columnKey: MaterialColumnKey): OverviewSortField | null {
  if (columnKey === 'material') {
    return 'finalScore'
  }

  if (columnKey === 'launchDate') {
    return 'firstOnlineDate'
  }

  if (columnKey === 'offlineDate') {
    return 'lastOnlineDate'
  }

  if (isOverviewMetricKey(columnKey)) {
    return columnKey
  }

  return null
}

function renderMetricCell(
  columnKey: OverviewMetricKey,
  material: OverviewMaterialRecord,
) {
  return formatOverviewMetricValue(columnKey, material[columnKey])
}

function SortIndicator({
  active,
  direction,
}: {
  active: boolean
  direction: OverviewSortState['direction']
}) {
  return (
    <span className="overview-table__sort-indicator" aria-hidden="true">
      <span className={`overview-table__sort-triangle is-up ${active && direction === 'asc' ? 'is-active' : ''}`} />
      <span className={`overview-table__sort-triangle is-down ${active && direction === 'desc' ? 'is-active' : ''}`} />
    </span>
  )
}

function OverviewMaterialsTable({
  materials,
  totalRows,
  currentPage,
  pageCount,
  pageSize,
  sortState,
  selectedMetricKeys,
  defaultMetricScheme,
  customMetricSchemes,
  activeMetricSchemeId,
  activeMetricSchemeName,
  activeMetricSchemeSource,
  selectedCanonicalMaterialName,
  onSelect,
  onSortChange,
  onPageChange,
  onApplyMetricScheme,
  onApplyTemporaryMetricScheme,
  onCreateMetricScheme,
  onOverwriteMetricScheme,
  onDeleteMetricScheme,
}: OverviewMaterialsTableProps) {
  const [copiedMaterialName, setCopiedMaterialName] = useState<string | null>(null)
  const startRow = totalRows === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const endRow = totalRows === 0 ? 0 : Math.min(currentPage * pageSize, totalRows)
  const columns = useMemo(
    () => buildOverviewTableColumns(selectedMetricKeys),
    [selectedMetricKeys],
  )

  useEffect(() => {
    if (!copiedMaterialName) {
      return undefined
    }

    const timer = window.setTimeout(() => {
      setCopiedMaterialName(null)
    }, 1200)

    return () => {
      window.clearTimeout(timer)
    }
  }, [copiedMaterialName])

  async function handleCopyMaterialName(
    event: MouseEvent<HTMLButtonElement>,
    materialName: string,
  ) {
    event.stopPropagation()

    try {
      await navigator.clipboard.writeText(materialName)
      setCopiedMaterialName(materialName)
    } catch {
      setCopiedMaterialName(null)
    }
  }

  function renderCell(columnKey: MaterialColumnKey, material: OverviewMaterialRecord) {
    if (isOverviewMetricKey(columnKey)) {
      return renderMetricCell(columnKey, material)
    }

    switch (columnKey) {
      case 'material': {
        const materialName = formatText(material.primaryMaterialName)
        const isCopied = copiedMaterialName === materialName
        const isHighRisk = material.finalScore !== null && material.finalScore < 60

        return (
          <div className={`overview-table__material ${isHighRisk ? 'is-high-risk' : ''}`.trim()}>
            <button
              type="button"
              className="overview-table__title-button"
              title={`${isCopied ? '已复制' : '点击复制'}：${materialName}`}
              onClick={(event) => handleCopyMaterialName(event, materialName)}
            >
              <span className="overview-table__primary">{materialName}</span>
            </button>

            <span className="overview-table__secondary overview-table__secondary--material">
              {formatInteger(material.materialIdCount)} 个素材ID
              {isCopied ? <em className="overview-table__copy-state">已复制</em> : null}
            </span>

            <span className="overview-table__material-score">
              {formatScore(material.finalScore)}
            </span>
          </div>
        )
      }
      case 'launchDate':
        return (
          <div className="overview-table__delivery-time">
            <span className="overview-table__delivery-line">
              <span className="overview-table__delivery-prefix">上</span>
              <span className="overview-table__delivery-value">
                {formatDate(material.firstOnlineDate)}
              </span>
            </span>
            <span className="overview-table__delivery-line overview-table__delivery-line--secondary">
              <span className="overview-table__delivery-prefix">下</span>
              <span className="overview-table__delivery-value">
                {formatDate(material.lastOnlineDate)}
              </span>
            </span>
          </div>
        )
      case 'offlineDate':
        return formatDate(material.lastOnlineDate)
      case 'statusTag':
        return (
          <div className="overview-table__status-stack">
            <OverviewStatusBadge
              label={material.status}
              tone={getStatusTone(material.status)}
            />
            <OverviewStatusBadge
              label={material.tag}
              tone={getTagTone(material.tag)}
              title={material.tagHoverReason}
            />
          </div>
        )
      default:
        return '--'
    }
  }

  return (
    <section className="overview-panel overview-panel--materials">
      <div className="overview-panel__header overview-panel__header--materials">
        <div>
          <h2 className="overview-panel__title">素材决策主表</h2>
        </div>

        <div className="overview-table__header-actions">
          <span className="overview-table__count">
            共 {formatInteger(totalRows)} 条素材
          </span>
          <OverviewMetricSelector
            defaultScheme={defaultMetricScheme}
            customSchemes={customMetricSchemes}
            activeSchemeId={activeMetricSchemeId}
            activeSchemeName={activeMetricSchemeName}
            activeSchemeSource={activeMetricSchemeSource}
            selectedMetricKeys={selectedMetricKeys}
            onApplyScheme={onApplyMetricScheme}
            onApplyTemporaryScheme={onApplyTemporaryMetricScheme}
            onCreateScheme={onCreateMetricScheme}
            onOverwriteScheme={onOverwriteMetricScheme}
            onDeleteScheme={onDeleteMetricScheme}
          />
        </div>
      </div>

      <div className="overview-panel__body overview-panel__body--materials">
        <div className="overview-table-wrap overview-table-wrap--materials">
          <table className="overview-table">
            <colgroup>
              {columns.map((column) => (
                <col key={column.key} style={{ width: `${column.minWidth}px` }} />
              ))}
            </colgroup>

            <thead>
              <tr>
                {columns.map((column) => {
                  const sortField = getSortField(column.key)
                  const isSorted = sortField === sortState.field

                  return (
                    <th
                      key={column.key}
                      style={{ minWidth: column.minWidth }}
                      className={[
                        column.align === 'right' ? 'is-right' : '',
                        column.key === 'launchDate' ? 'overview-table__head--delivery-time' : '',
                        column.key === 'material' ? 'is-sticky-left' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {sortField ? (
                        <button
                          type="button"
                          className={[
                            'overview-table__sort-btn',
                            column.key === 'material' ? 'overview-table__sort-btn--material' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => onSortChange(sortField)}
                        >
                          <span>{column.label}</span>
                          {column.key === 'material' ? (
                            <span className="overview-table__sort-hint">按评分</span>
                          ) : null}
                          <SortIndicator active={isSorted} direction={sortState.direction} />
                        </button>
                      ) : (
                        column.label
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {materials.map((material) => (
                <tr
                  key={material.canonicalMaterialName}
                  className={
                    selectedCanonicalMaterialName === material.canonicalMaterialName
                      ? 'is-selected'
                      : undefined
                  }
                  onClick={() => onSelect(material.canonicalMaterialName)}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={[
                        column.align === 'right' ? 'is-right' : '',
                        column.key === 'launchDate' ? 'overview-table__cell--delivery-time' : '',
                        column.key === 'material' ? 'is-sticky-left' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {renderCell(column.key, material)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overview-pagination overview-pagination--materials">
        <p className="overview-pagination__summary">
          当前显示 {formatInteger(startRow)} - {formatInteger(endRow)} / {formatInteger(totalRows)}
        </p>

        <div className="overview-pagination__actions">
          <button
            type="button"
            className="overview-link-button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1}
          >
            上一页
          </button>

          <span className="overview-pagination__status">
            第 {formatInteger(currentPage)} / {formatInteger(pageCount)} 页
          </span>

          <button
            type="button"
            className="overview-link-button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage >= pageCount}
          >
            下一页
          </button>
        </div>
      </div>
    </section>
  )
}

export default OverviewMaterialsTable
