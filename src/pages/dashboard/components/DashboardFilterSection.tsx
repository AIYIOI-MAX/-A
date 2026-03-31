import { useEffect, useMemo, useRef, useState } from 'react'
import { DASHBOARD_QUICK_DATE_OPTIONS, DASHBOARD_TYPE_OPTIONS } from '../constants'
import type { DashboardDateRange } from '../types'

interface DashboardFilterSectionProps {
  selectedType: string
  selectedModule: string
  dateRange: DashboardDateRange
  onTypeChange: (value: string) => void
  onModuleChange: (value: string) => void
  onDateRangeChange: (value: DashboardDateRange) => void
}

function formatDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function DashboardFilterSection({
  selectedType,
  selectedModule,
  dateRange,
  onTypeChange,
  onModuleChange,
  onDateRangeChange,
}: DashboardFilterSectionProps) {
  const [datePanelOpen, setDatePanelOpen] = useState(false)
  const datePanelRef = useRef<HTMLDivElement | null>(null)

  const typeOption =
    DASHBOARD_TYPE_OPTIONS.find((item) => item.value === selectedType) ??
    DASHBOARD_TYPE_OPTIONS[0]

  const activeQuickLabel = useMemo(() => {
    return (
      DASHBOARD_QUICK_DATE_OPTIONS.find((item) => item.value === dateRange.quickValue)
        ?.label ?? '自定义'
    )
  }, [dateRange.quickValue])

  const dateTriggerLabel = useMemo(() => {
    if (dateRange.startDate && dateRange.endDate) {
      if (dateRange.startDate === dateRange.endDate) {
        return dateRange.startDate
      }

      return `${dateRange.startDate} ~ ${dateRange.endDate}`
    }

    return '选择日期'
  }, [dateRange.endDate, dateRange.startDate])

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!datePanelRef.current?.contains(event.target as Node)) {
        setDatePanelOpen(false)
      }
    }

    if (datePanelOpen) {
      document.addEventListener('mousedown', handlePointerDown)
    }

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [datePanelOpen])

  function handleQuickChange(value: DashboardDateRange['quickValue']) {
    const today = new Date()
    const start = new Date(today)
    const end = new Date(today)

    if (value === 'yesterday') {
      start.setDate(today.getDate() - 1)
      end.setDate(today.getDate() - 1)
    }

    if (value === 'last3Days') {
      start.setDate(today.getDate() - 2)
    }

    if (value === 'last7Days') {
      start.setDate(today.getDate() - 6)
    }

    if (value === 'thisMonth') {
      start.setDate(1)
    }

    if (value === 'lastMonth') {
      start.setMonth(today.getMonth() - 1, 1)
      end.setDate(0)
    }

    onDateRangeChange({
      quickValue: value,
      startDate: value === 'custom' ? dateRange.startDate : formatDate(start),
      endDate: value === 'custom' ? dateRange.endDate : formatDate(end),
    })
  }

  return (
    <section className="dashboard-page__toolbar-section">
      <div className="dashboard-page__toolbar-bar">
        <div className="dashboard-page__toolbar-title">筛选</div>

        <div className="dashboard-page__toolbar-items">
          <label className="dashboard-page__toolbar-item">
            <span className="dashboard-page__toolbar-item-key">类型</span>
            <select
              value={selectedType}
              onChange={(event) => onTypeChange(event.target.value)}
              className="dashboard-page__select dashboard-page__select--toolbar"
            >
              {DASHBOARD_TYPE_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="dashboard-page__toolbar-item">
            <span className="dashboard-page__toolbar-item-key">模块</span>
            <select
              value={selectedModule}
              onChange={(event) => onModuleChange(event.target.value)}
              className="dashboard-page__select dashboard-page__select--toolbar"
            >
              {typeOption.modules.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <div className="dashboard-page__toolbar-item dashboard-page__toolbar-item--date" ref={datePanelRef}>
            <span className="dashboard-page__toolbar-item-key">日期</span>

            <button
              type="button"
              className={`dashboard-page__date-trigger ${
                datePanelOpen ? 'dashboard-page__date-trigger--active' : ''
              }`}
              onClick={() => setDatePanelOpen((current) => !current)}
            >
              <span className="dashboard-page__date-trigger-main">{dateTriggerLabel}</span>
              <span className="dashboard-page__date-trigger-sub">{activeQuickLabel}</span>
              <span
                className={`dashboard-page__date-trigger-arrow ${
                  datePanelOpen ? 'dashboard-page__date-trigger-arrow--open' : ''
                }`}
              >
                ▾
              </span>
            </button>

            {datePanelOpen ? (
              <div className="dashboard-page__date-popover">
                <div className="dashboard-page__date-quick-list">
                  {DASHBOARD_QUICK_DATE_OPTIONS.map((item) => {
                    const active = dateRange.quickValue === item.value

                    return (
                      <button
                        key={item.value}
                        type="button"
                        className={`dashboard-page__date-quick-btn ${
                          active ? 'dashboard-page__date-quick-btn--active' : ''
                        }`}
                        onClick={() => handleQuickChange(item.value)}
                      >
                        {item.label}
                      </button>
                    )
                  })}
                </div>

                <div className="dashboard-page__date-panel">
                  <div className="dashboard-page__date-range-row">
                    <input
                      type="date"
                      value={dateRange.startDate}
                      className="dashboard-page__input dashboard-page__input--toolbar"
                      onChange={(event) =>
                        onDateRangeChange({
                          ...dateRange,
                          quickValue: 'custom',
                          startDate: event.target.value,
                        })
                      }
                    />

                    <span className="dashboard-page__date-range-separator">至</span>

                    <input
                      type="date"
                      value={dateRange.endDate}
                      className="dashboard-page__input dashboard-page__input--toolbar"
                      min={dateRange.startDate}
                      onChange={(event) =>
                        onDateRangeChange({
                          ...dateRange,
                          quickValue: 'custom',
                          endDate: event.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="dashboard-page__date-panel-footer">
                    <button
                      type="button"
                      className="dashboard-page__action-btn dashboard-page__action-btn--strong"
                      onClick={() => setDatePanelOpen(false)}
                    >
                      完成
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

export default DashboardFilterSection