import type { KpiProgressFilters, KpiTargetsPayload } from '../types'

interface KpiProgressFiltersProps {
  filters: KpiProgressFilters
  targetsPayload: KpiTargetsPayload
  onFilterChange: <Key extends keyof KpiProgressFilters>(
    key: Key,
    value: KpiProgressFilters[Key],
  ) => void
  onReload: () => void
}

export default function KpiProgressFilters({
  filters,
  targetsPayload,
  onFilterChange,
  onReload,
}: KpiProgressFiltersProps) {
  return (
    <section className="kpi-progress-toolbar">
      <div className="kpi-progress-toolbar__grid">
        <label className="kpi-progress-toolbar__field">
          <span className="kpi-progress-toolbar__label">KPI 月份</span>
          <input
            type="month"
            className="kpi-progress-input"
            value={filters.targetMonth}
            onChange={(event) => onFilterChange('targetMonth', event.target.value)}
          />
        </label>
        <label className="kpi-progress-toolbar__field">
          <span className="kpi-progress-toolbar__label">类型</span>
          <select
            className="kpi-progress-select"
            value={filters.selectedType}
            onChange={(event) => onFilterChange('selectedType', event.target.value)}
          >
            {targetsPayload.filterOptions.typeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="kpi-progress-toolbar__field">
          <span className="kpi-progress-toolbar__label">模块</span>
          <select
            className="kpi-progress-select"
            value={filters.selectedModule}
            onChange={(event) => onFilterChange('selectedModule', event.target.value)}
          >
            {targetsPayload.filterOptions.moduleOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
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
