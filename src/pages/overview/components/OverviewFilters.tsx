import DateRangePicker from '../../../shared/date/DateRangePicker'
import SingleDatePicker from '../../../shared/date/SingleDatePicker'
import {
  ALL_FILTER_VALUE,
  STATUS_FILTER_OPTIONS,
  TAG_FILTER_OPTIONS,
} from '../constants'
import type { OverviewFilters as OverviewFiltersState } from '../types'

type OverviewFiltersProps = {
  filters: OverviewFiltersState
  typeOptions: string[]
  moduleOptions: string[]
  onFilterChange: <Key extends keyof OverviewFiltersState>(
    key: Key,
    value: OverviewFiltersState[Key],
  ) => void
  onDateRangeChange: (value: { startDate: string; endDate: string }) => void
  onJudgmentDateChange: (value: string) => void
  onReset: () => void
  onQuery: () => void
}

function renderLabel(value: string) {
  return value === ALL_FILTER_VALUE ? '全部' : value
}

function OverviewFilters({
  filters,
  typeOptions,
  moduleOptions,
  onFilterChange,
  onDateRangeChange,
  onJudgmentDateChange,
  onReset,
  onQuery,
}: OverviewFiltersProps) {
  return (
    <section className="overview-toolbar">
      <DateRangePicker
        label="统计区间"
        startDate={filters.startDate}
        endDate={filters.endDate}
        onApply={onDateRangeChange}
      />

      <SingleDatePicker
        label="判定日期"
        value={filters.judgmentDate}
        minDate={filters.startDate}
        maxDate={filters.endDate}
        onApply={onJudgmentDateChange}
      />

      <label className="overview-toolbar__field">
        <span className="overview-toolbar__label">素材类型</span>
        <select
          className="overview-select"
          value={filters.selectedType}
          onChange={(event) => onFilterChange('selectedType', event.target.value)}
        >
          {typeOptions.map((item) => (
            <option key={item} value={item}>
              {renderLabel(item)}
            </option>
          ))}
        </select>
      </label>

      <label className="overview-toolbar__field">
        <span className="overview-toolbar__label">模块</span>
        <select
          className="overview-select"
          value={filters.selectedModule}
          onChange={(event) => onFilterChange('selectedModule', event.target.value)}
        >
          {moduleOptions.map((item) => (
            <option key={item} value={item}>
              {renderLabel(item)}
            </option>
          ))}
        </select>
      </label>

      <label className="overview-toolbar__field">
        <span className="overview-toolbar__label">状态</span>
        <select
          className="overview-select"
          value={filters.selectedStatus}
          onChange={(event) =>
            onFilterChange('selectedStatus', event.target.value as OverviewFiltersState['selectedStatus'])
          }
        >
          {STATUS_FILTER_OPTIONS.map((item) => (
            <option key={item} value={item}>
              {renderLabel(item)}
            </option>
          ))}
        </select>
      </label>

      <label className="overview-toolbar__field">
        <span className="overview-toolbar__label">标签</span>
        <select
          className="overview-select"
          value={filters.selectedTag}
          onChange={(event) =>
            onFilterChange('selectedTag', event.target.value as OverviewFiltersState['selectedTag'])
          }
        >
          {TAG_FILTER_OPTIONS.map((item) => (
            <option key={item} value={item}>
              {renderLabel(item)}
            </option>
          ))}
        </select>
      </label>

      <label className="overview-toolbar__field overview-toolbar__field--keyword">
        <span className="overview-toolbar__label">关键词</span>
        <input
          className="overview-input"
          type="text"
          value={filters.keyword}
          placeholder="搜索素材名称或素材 ID"
          onChange={(event) => onFilterChange('keyword', event.target.value)}
        />
      </label>

      <div className="overview-toolbar__actions">
        <button
          type="button"
          className="overview-link-button"
          onClick={onReset}
        >
          重置
        </button>
        <button
          type="button"
          className="overview-primary-button"
          onClick={onQuery}
        >
          刷新
        </button>
      </div>
    </section>
  )
}

export default OverviewFilters
