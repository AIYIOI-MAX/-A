import DateRangePicker from '../../../shared/date/DateRangePicker'
import SingleDatePicker from '../../../shared/date/SingleDatePicker'
import type {
  MaterialRecommendationsFilterOptions,
  MaterialRecommendationsFilters,
} from '../types'

interface MaterialRecommendationFiltersProps {
  filters: MaterialRecommendationsFilters
  filterOptions: MaterialRecommendationsFilterOptions
  onDateRangeChange: (value: { startDate: string; endDate: string }) => void
  onFilterChange: <Key extends keyof MaterialRecommendationsFilters>(
    key: Key,
    value: MaterialRecommendationsFilters[Key],
  ) => void
  onReload: () => void
}

export default function MaterialRecommendationFilters({
  filters,
  filterOptions,
  onDateRangeChange,
  onFilterChange,
  onReload,
}: MaterialRecommendationFiltersProps) {
  return (
    <section className="material-recommendations-toolbar">
      <div className="material-recommendations-toolbar__grid">
        <DateRangePicker
          label="统计区间"
          startDate={filters.startDate}
          endDate={filters.endDate}
          onApply={onDateRangeChange}
          secondaryButtonClassName="material-recommendations-secondary-button"
          primaryButtonClassName="material-recommendations-primary-button"
        />
        <SingleDatePicker
          label="判定日期"
          value={filters.judgmentDate}
          minDate={filters.startDate}
          maxDate={filters.endDate}
          onApply={(value) => onFilterChange('judgmentDate', value)}
          secondaryButtonClassName="material-recommendations-secondary-button"
          primaryButtonClassName="material-recommendations-primary-button"
        />
        <label className="material-recommendations-toolbar__field">
          <span className="material-recommendations-toolbar__label">类型</span>
          <select
            className="material-recommendations-select"
            value={filters.selectedType}
            onChange={(event) => onFilterChange('selectedType', event.target.value)}
          >
            {filterOptions.typeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="material-recommendations-toolbar__field">
          <span className="material-recommendations-toolbar__label">模块</span>
          <select
            className="material-recommendations-select"
            value={filters.selectedModule}
            onChange={(event) => onFilterChange('selectedModule', event.target.value)}
          >
            {filterOptions.moduleOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="material-recommendations-toolbar__actions">
        <button
          type="button"
          className="material-recommendations-secondary-button"
          onClick={onReload}
        >
          刷新建议
        </button>
      </div>
    </section>
  )
}
