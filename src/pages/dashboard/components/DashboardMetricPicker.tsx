import { useMemo, useState } from 'react'
import {
  DASHBOARD_MAX_METRICS,
  DASHBOARD_METRIC_OPTIONS,
  DASHBOARD_MIN_METRICS,
} from '../constants'
import type { DashboardMetricKey } from '../types'

interface DashboardMetricPickerProps {
  title: string
  selectedMetrics: DashboardMetricKey[]
  onConfirm: (metrics: DashboardMetricKey[]) => void
}

function DashboardMetricPicker({
  title,
  selectedMetrics,
  onConfirm,
}: DashboardMetricPickerProps) {
  const [open, setOpen] = useState(false)
  const [draftMetrics, setDraftMetrics] = useState<DashboardMetricKey[]>(selectedMetrics)

  const selectedCount = draftMetrics.length
  const selectedSet = useMemo(() => new Set(draftMetrics), [draftMetrics])

  function handleOpen() {
    setDraftMetrics(selectedMetrics)
    setOpen(true)
  }

  function handleToggle(metricKey: DashboardMetricKey) {
    const exists = selectedSet.has(metricKey)

    if (exists) {
      if (draftMetrics.length <= DASHBOARD_MIN_METRICS) return
      setDraftMetrics(draftMetrics.filter((item) => item !== metricKey))
      return
    }

    if (draftMetrics.length >= DASHBOARD_MAX_METRICS) return
    setDraftMetrics([...draftMetrics, metricKey])
  }

  function handleConfirm() {
    onConfirm(draftMetrics)
    setOpen(false)
  }

  return (
    <>
      <button type="button" className="dashboard-page__action-btn" onClick={handleOpen}>
        指标筛选
      </button>

      {open ? (
        <div className="dashboard-page__modal-mask">
          <div className="dashboard-page__modal">
            <div className="dashboard-page__modal-header">
              <div>
                <h3 className="dashboard-page__modal-title">{title}</h3>
                <p className="dashboard-page__modal-subtitle">
                  最少 {DASHBOARD_MIN_METRICS} 个，最多 {DASHBOARD_MAX_METRICS} 个，当前{' '}
                  {selectedCount} 个
                </p>
              </div>

              <button
                type="button"
                className="dashboard-page__modal-close"
                onClick={() => setOpen(false)}
              >
                关闭
              </button>
            </div>

            <div className="dashboard-page__metric-grid">
              {DASHBOARD_METRIC_OPTIONS.map((metric) => {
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
                    <span>{metric.label}</span>
                  </label>
                )
              })}
            </div>

            <div className="dashboard-page__modal-footer">
              <button
                type="button"
                className="dashboard-page__action-btn dashboard-page__action-btn--ghost"
                onClick={() => setOpen(false)}
              >
                取消
              </button>

              <button
                type="button"
                className="dashboard-page__action-btn dashboard-page__action-btn--strong"
                onClick={handleConfirm}
              >
                确认
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export default DashboardMetricPicker