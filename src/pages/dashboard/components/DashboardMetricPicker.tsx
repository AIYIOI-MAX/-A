import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  DASHBOARD_MAX_METRICS,
  DASHBOARD_METRIC_GROUPS,
  DASHBOARD_MIN_METRICS,
} from '../constants'
import { dashboardGetMetricOption } from '../utils/dashboardMetric'
import type { DashboardMetricGroup, DashboardMetricKey } from '../types'

interface DashboardMetricPickerProps {
  title: string
  selectedMetrics: DashboardMetricKey[]
  onConfirm: (metrics: DashboardMetricKey[]) => void
}

function reorderMetricList(
  metrics: DashboardMetricKey[],
  activeKey: DashboardMetricKey,
  targetKey: DashboardMetricKey,
) {
  const currentIndex = metrics.indexOf(activeKey)
  const targetIndex = metrics.indexOf(targetKey)

  if (
    currentIndex < 0 ||
    targetIndex < 0 ||
    currentIndex === targetIndex
  ) {
    return metrics
  }

  const nextMetrics = [...metrics]
  const [activeMetric] = nextMetrics.splice(currentIndex, 1)
  nextMetrics.splice(targetIndex, 0, activeMetric)
  return nextMetrics
}

function DashboardMetricPicker({
  title,
  selectedMetrics,
  onConfirm,
}: DashboardMetricPickerProps) {
  const [open, setOpen] = useState(false)
  const [draftMetrics, setDraftMetrics] = useState<DashboardMetricKey[]>(selectedMetrics)
  const [activeGroup, setActiveGroup] = useState<DashboardMetricGroup>(
    DASHBOARD_METRIC_GROUPS[0].group,
  )
  const [metricSearchTerm, setMetricSearchTerm] = useState('')
  const [draggingMetricKey, setDraggingMetricKey] = useState<DashboardMetricKey | null>(null)
  const [dragOverMetricKey, setDragOverMetricKey] = useState<DashboardMetricKey | null>(null)

  const libraryScrollRef = useRef<HTMLDivElement | null>(null)
  const quickLocateLockRef = useRef(false)
  const quickLocateLockTimerRef = useRef<number | null>(null)
  const groupSectionRefs = useRef<
    Partial<Record<DashboardMetricGroup, HTMLElement | null>>
  >({})

  const selectedCount = draftMetrics.length
  const selectedSet = useMemo(() => new Set(draftMetrics), [draftMetrics])
  const filteredMetricGroups = useMemo(() => {
    const normalizedSearchTerm = metricSearchTerm.trim().toLowerCase()

    if (!normalizedSearchTerm) {
      return DASHBOARD_METRIC_GROUPS
    }

    return DASHBOARD_METRIC_GROUPS.map((group) => ({
      ...group,
      metrics: group.metrics.filter((metric) => (
        metric.label.toLowerCase().includes(normalizedSearchTerm)
      )),
    })).filter((group) => group.metrics.length > 0)
  }, [metricSearchTerm])

  const clearQuickLocateLock = useCallback(() => {
    quickLocateLockRef.current = false

    if (quickLocateLockTimerRef.current !== null) {
      window.clearTimeout(quickLocateLockTimerRef.current)
      quickLocateLockTimerRef.current = null
    }
  }, [])

  function handleOpen() {
    clearQuickLocateLock()
    setDraftMetrics(selectedMetrics)
    setDraggingMetricKey(null)
    setDragOverMetricKey(null)
    setMetricSearchTerm('')
    setActiveGroup(DASHBOARD_METRIC_GROUPS[0].group)
    setOpen(true)
  }

  function handleClose() {
    clearQuickLocateLock()
    setOpen(false)
    setDraggingMetricKey(null)
    setDragOverMetricKey(null)
    setMetricSearchTerm('')
  }

  function handleToggle(metricKey: DashboardMetricKey) {
    setDraftMetrics((current) => {
      const exists = current.includes(metricKey)

      if (exists) {
        if (current.length <= DASHBOARD_MIN_METRICS) return current
        return current.filter((item) => item !== metricKey)
      }

      if (current.length >= DASHBOARD_MAX_METRICS) return current
      return [...current, metricKey]
    })
  }

  function handleMove(metricKey: DashboardMetricKey, direction: 'up' | 'down') {
    setDraftMetrics((current) => {
      const index = current.indexOf(metricKey)
      const targetIndex = direction === 'up' ? index - 1 : index + 1

      if (index < 0 || targetIndex < 0 || targetIndex >= current.length) {
        return current
      }

      const nextMetrics = [...current]
      const [activeMetric] = nextMetrics.splice(index, 1)
      nextMetrics.splice(targetIndex, 0, activeMetric)
      return nextMetrics
    })
  }

  function scrollToGroup(group: DashboardMetricGroup) {
    const container = libraryScrollRef.current
    const section = groupSectionRefs.current[group]
    if (!container || !section) {
      return
    }

    const containerTop = container.getBoundingClientRect().top
    const sectionTop = section.getBoundingClientRect().top
    const nextTop = container.scrollTop + (sectionTop - containerTop) - 8

    container.scrollTo({
      top: Math.max(nextTop, 0),
      behavior: 'smooth',
    })
  }

  function handleQuickLocate(group: DashboardMetricGroup) {
    clearQuickLocateLock()
    quickLocateLockRef.current = true
    setActiveGroup(group)
    scrollToGroup(group)

    quickLocateLockTimerRef.current = window.setTimeout(() => {
      quickLocateLockRef.current = false
      quickLocateLockTimerRef.current = null
    }, 520)
  }

  function handleConfirm() {
    onConfirm(draftMetrics)
    handleClose()
  }

  function handleDragStart(metricKey: DashboardMetricKey) {
    setDraggingMetricKey(metricKey)
    setDragOverMetricKey(metricKey)
  }

  function handleDrop(targetMetricKey: DashboardMetricKey) {
    if (!draggingMetricKey) {
      return
    }

    setDraftMetrics((current) =>
      reorderMetricList(current, draggingMetricKey, targetMetricKey),
    )
    setDraggingMetricKey(null)
    setDragOverMetricKey(null)
  }

  useEffect(() => {
    if (!open) {
      return
    }

    const container = libraryScrollRef.current
    if (!container) {
      return
    }

    const resetScroll = window.requestAnimationFrame(() => {
      container.scrollTop = 0
      setActiveGroup(DASHBOARD_METRIC_GROUPS[0].group)
    })

    const updateActiveGroup = () => {
      if (quickLocateLockRef.current) {
        return
      }

      const containerTop = container.getBoundingClientRect().top
      let nextGroup = DASHBOARD_METRIC_GROUPS[0].group

      DASHBOARD_METRIC_GROUPS.forEach(({ group }) => {
        const section = groupSectionRefs.current[group]
        const sectionTop = section
          ? section.getBoundingClientRect().top - containerTop
          : Number.POSITIVE_INFINITY

        if (sectionTop <= 24) {
          nextGroup = group
        }
      })

      setActiveGroup(nextGroup)
    }

    updateActiveGroup()
    container.addEventListener('scroll', updateActiveGroup, { passive: true })

    return () => {
      window.cancelAnimationFrame(resetScroll)
      clearQuickLocateLock()
      container.removeEventListener('scroll', updateActiveGroup)
    }
  }, [open, clearQuickLocateLock])

  return (
    <>
      <button type="button" className="dashboard-page__action-btn" onClick={handleOpen}>
        指标筛选（{selectedMetrics.length}）
      </button>

      {open ? (
        <div className="dashboard-page__modal-mask">
          <div className="dashboard-page__modal dashboard-page__modal--metric-picker">
            <div className="dashboard-page__modal-header">
              <div className="dashboard-page__metric-toolbar">
                <div className="dashboard-page__metric-toolbar-title">
                  可选自定义列
                </div>
                <div className="dashboard-page__metric-tabs" aria-label={title}>
                  {DASHBOARD_METRIC_GROUPS.map(({ group }, index) => (
                    <button
                      key={group}
                      type="button"
                      className={`dashboard-page__metric-tab ${
                        activeGroup === group ? 'dashboard-page__metric-tab--active' : ''
                      } ${index === 0 ? 'dashboard-page__metric-tab--primary' : ''}`}
                      onClick={() => handleQuickLocate(group)}
                    >
                      {group}
                    </button>
                  ))}
                </div>
                <label className="dashboard-page__metric-search">
                  <span className="dashboard-page__metric-search-icon">⌕</span>
                  <input
                    type="search"
                    value={metricSearchTerm}
                    onChange={(event) => setMetricSearchTerm(event.target.value)}
                    placeholder="搜索指标"
                    aria-label="搜索指标"
                  />
                </label>
              </div>

              <button
                type="button"
                className="dashboard-page__modal-close"
                onClick={handleClose}
              >
                关闭
              </button>
            </div>

            <div className="dashboard-page__metric-layout dashboard-page__metric-layout--three-column">
              <div className="dashboard-page__metric-library">
                <div className="dashboard-page__metric-panel-head">
                  <div>
                    <div className="dashboard-page__metric-panel-title">可选指标</div>
                    <div className="dashboard-page__metric-panel-tip">
                      最少 {DASHBOARD_MIN_METRICS} 项，最多 {DASHBOARD_MAX_METRICS} 项
                    </div>
                  </div>
                </div>

                <div
                  ref={libraryScrollRef}
                  className="dashboard-page__metric-group-list"
                >
                  {filteredMetricGroups.map((group) => (
                    <section
                      key={group.group}
                      ref={(node) => {
                        groupSectionRefs.current[group.group] = node
                      }}
                      className={`dashboard-page__metric-group ${
                        activeGroup === group.group
                          ? 'dashboard-page__metric-group--active'
                          : ''
                      }`}
                    >
                      <div className="dashboard-page__metric-group-title">{group.group}</div>
                      <div className="dashboard-page__metric-group-grid">
                        {group.metrics.map((metric) => {
                          const checked = selectedSet.has(metric.key)

                          return (
                            <label
                              key={metric.key}
                              className={`dashboard-page__metric-option ${
                                checked ? 'dashboard-page__metric-option--checked' : ''
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggle(metric.key)}
                              />
                              <span className="dashboard-page__metric-option-label">
                                {metric.label}
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              </div>

              <aside className="dashboard-page__metric-selected">
                <div className="dashboard-page__metric-panel-head">
                  <div>
                    <div className="dashboard-page__metric-panel-title">
                      已添加 {selectedCount} 项
                    </div>
                    <div className="dashboard-page__metric-panel-tip">
                      最多可选 {DASHBOARD_MAX_METRICS} 项，最少选择 {DASHBOARD_MIN_METRICS} 项
                    </div>
                  </div>
                </div>

                <div className="dashboard-page__metric-selected-list">
                  {draftMetrics.map((metricKey, index) => {
                    const metric = dashboardGetMetricOption(metricKey)
                    const canMoveUp = index > 0
                    const canMoveDown = index < draftMetrics.length - 1
                    const canRemove = draftMetrics.length > DASHBOARD_MIN_METRICS
                    const dragging = draggingMetricKey === metricKey
                    const dragOver = dragOverMetricKey === metricKey

                    return (
                      <div
                        key={metricKey}
                        className={`dashboard-page__metric-selected-item ${
                          dragging ? 'dashboard-page__metric-selected-item--dragging' : ''
                        } ${
                          dragOver && draggingMetricKey !== metricKey
                            ? 'dashboard-page__metric-selected-item--drag-over'
                            : ''
                        }`}
                        draggable
                        onDragStart={() => handleDragStart(metricKey)}
                        onDragOver={(event) => {
                          event.preventDefault()
                          if (draggingMetricKey && draggingMetricKey !== metricKey) {
                            setDragOverMetricKey(metricKey)
                          }
                        }}
                        onDrop={(event) => {
                          event.preventDefault()
                          handleDrop(metricKey)
                        }}
                        onDragEnd={() => {
                          setDraggingMetricKey(null)
                          setDragOverMetricKey(null)
                        }}
                      >
                        <div className="dashboard-page__metric-selected-main">
                          <button
                            type="button"
                            className="dashboard-page__metric-drag-handle"
                            aria-label={`拖动排序 ${metric.label}`}
                          >
                            ⋮⋮
                          </button>
                          <span className="dashboard-page__metric-selected-index">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <div className="dashboard-page__metric-selected-text">
                            <div className="dashboard-page__metric-selected-label">
                              {metric.label}
                            </div>
                            <div className="dashboard-page__metric-selected-group">
                              {metric.group}
                            </div>
                          </div>
                        </div>

                        <div className="dashboard-page__metric-selected-actions">
                          <button
                            type="button"
                            className="dashboard-page__metric-icon-btn"
                            onClick={() => handleMove(metricKey, 'up')}
                            disabled={!canMoveUp}
                            aria-label={`上移 ${metric.label}`}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="dashboard-page__metric-icon-btn"
                            onClick={() => handleMove(metricKey, 'down')}
                            disabled={!canMoveDown}
                            aria-label={`下移 ${metric.label}`}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="dashboard-page__metric-icon-btn dashboard-page__metric-icon-btn--danger"
                            onClick={() => handleToggle(metricKey)}
                            disabled={!canRemove}
                            aria-label={`移除 ${metric.label}`}
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </aside>
            </div>

            <div className="dashboard-page__modal-footer">
              <button
                type="button"
                className="dashboard-page__action-btn dashboard-page__action-btn--ghost"
                onClick={handleClose}
              >
                取消
              </button>

              <button
                type="button"
                className="dashboard-page__action-btn dashboard-page__action-btn--strong"
                onClick={handleConfirm}
              >
                确定
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export default DashboardMetricPicker
