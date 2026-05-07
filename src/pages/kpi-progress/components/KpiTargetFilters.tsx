interface KpiTargetFiltersProps {
  targetMonth: string
  onTargetMonthChange: (value: string) => void
  onReload: () => void
}

export default function KpiTargetFilters({
  targetMonth,
  onTargetMonthChange,
  onReload,
}: KpiTargetFiltersProps) {
  return (
    <section className="kpi-progress-toolbar">
      <div className="kpi-progress-toolbar__grid">
        <label className="kpi-progress-toolbar__field">
          <span className="kpi-progress-toolbar__label">KPI 月份</span>
          <input
            type="month"
            className="kpi-progress-input"
            value={targetMonth}
            onChange={(event) => onTargetMonthChange(event.target.value)}
          />
        </label>
      </div>

      <div className="kpi-progress-toolbar__actions">
        <button type="button" className="kpi-progress-secondary-button" onClick={onReload}>
          刷新
        </button>
      </div>
    </section>
  )
}
