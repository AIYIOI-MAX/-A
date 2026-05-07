import SingleDatePicker from '../../../shared/date/SingleDatePicker'
import {
  RECOMMENDATION_HISTORY_START_DATE,
  getRecommendationTodayDate,
} from '../constants'
import type {
  MaterialRecommendationsFilterOptions,
  MaterialRecommendationsFilters,
} from '../types'

interface MaterialRecommendationFiltersProps {
  filters: MaterialRecommendationsFilters
  filterOptions: MaterialRecommendationsFilterOptions
  onFilterChange: <Key extends keyof MaterialRecommendationsFilters>(
    key: Key,
    value: MaterialRecommendationsFilters[Key],
  ) => void
  onReload: () => void
}

export default function MaterialRecommendationFilters({
  filters,
  filterOptions,
  onFilterChange,
  onReload,
}: MaterialRecommendationFiltersProps) {
  return (
    <section className="material-recommendations-toolbar">
      <div className="material-recommendations-toolbar__grid">
        <label className="material-recommendations-toolbar__field">
          <span className="material-recommendations-toolbar__label">统计口径</span>
          <span className="material-recommendations-fixed-date">全量历史素材</span>
        </label>

        <SingleDatePicker
          label="判定日期"
          value={filters.judgmentDate}
          minDate={RECOMMENDATION_HISTORY_START_DATE}
          maxDate={getRecommendationTodayDate()}
          onApply={(value) => onFilterChange('judgmentDate', value)}
          secondaryButtonClassName="material-recommendations-secondary-button"
          primaryButtonClassName="material-recommendations-primary-button"
        />

        <label className="material-recommendations-toolbar__field">
          <span className="material-recommendations-toolbar__label">类型</span>
          <select
            className="material-recommendations-select"
            value={filters.selectedType}
            onChange={(event) => {
              onFilterChange('selectedType', event.target.value)
              onFilterChange('selectedModule', 'all')
            }}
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
          重新加载
        </button>
      </div>
    </section>
  )
}
