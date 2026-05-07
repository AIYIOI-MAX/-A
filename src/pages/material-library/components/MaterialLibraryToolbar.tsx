import { MATERIAL_LIBRARY_ALL_VALUE } from '../constants'
import type {
  MaterialLibraryFilterOptions,
  MaterialLibraryFilters,
  MaterialLibraryOption,
  MaterialLibraryWindow,
} from '../types'
import MaterialLibraryFilterSelect from './MaterialLibraryFilterSelect'
import MaterialLibraryMultiSelect from './MaterialLibraryMultiSelect'
import MaterialLibraryMonthRangePicker from './MaterialLibraryMonthRangePicker'

interface MaterialLibraryToolbarProps {
  filters: MaterialLibraryFilters
  window: MaterialLibraryWindow | null
  filterOptions: MaterialLibraryFilterOptions
  onFilterChange: <Key extends keyof MaterialLibraryFilters>(
    key: Key,
    value: MaterialLibraryFilters[Key],
  ) => void
}

export default function MaterialLibraryToolbar({
  filters,
  window,
  filterOptions,
  onFilterChange,
}: MaterialLibraryToolbarProps) {
  const publishMonthOptions: MaterialLibraryOption[] = [
    { value: MATERIAL_LIBRARY_ALL_VALUE, label: '全部' },
    ...[...(window?.months ?? [])]
      .sort((left, right) => right.localeCompare(left))
      .map((month) => ({
        value: month,
        label: formatPublishMonthLabel(month),
      })),
  ]

  return (
    <section className="material-library-toolbar">
      <div className="material-library-toolbar__group material-library-toolbar__group--scope">
        <div className="material-library-toolbar__field material-library-toolbar__field--category">
          <span className="material-library-toolbar__label">类型</span>
          <MaterialLibraryFilterSelect
            value={filters.selectedCategory}
            options={filterOptions.categoryOptions}
            onChange={(value) => onFilterChange('selectedCategory', value)}
          />
        </div>

        <div className="material-library-toolbar__field material-library-toolbar__field--module">
          <span className="material-library-toolbar__label">模块</span>
          <MaterialLibraryFilterSelect
            value={filters.selectedModule}
            options={filterOptions.moduleOptions}
            onChange={(value) => onFilterChange('selectedModule', value)}
          />
        </div>

        <div className="material-library-toolbar__field material-library-toolbar__field--material-type">
          <span className="material-library-toolbar__label">素材类型</span>
          <MaterialLibraryFilterSelect
            value={filters.selectedType}
            options={filterOptions.typeOptions}
            onChange={(value) => onFilterChange('selectedType', value)}
          />
        </div>

      </div>

      <div className="material-library-toolbar__group material-library-toolbar__group--content">
        <div className="material-library-toolbar__field material-library-toolbar__field--content">
          <span className="material-library-toolbar__label">内容</span>
          <MaterialLibraryFilterSelect
            value={filters.selectedContent}
            options={filterOptions.contentOptions}
            onChange={(value) => onFilterChange('selectedContent', value)}
          />
        </div>

        <div className="material-library-toolbar__field material-library-toolbar__field--editor">
          <span className="material-library-toolbar__label">剪辑</span>
          <MaterialLibraryFilterSelect
            value={filters.selectedEditor}
            options={filterOptions.editorOptions}
            onChange={(value) => onFilterChange('selectedEditor', value)}
          />
        </div>
      </div>

      <div className="material-library-toolbar__group material-library-toolbar__group--time">
        <div className="material-library-toolbar__field material-library-toolbar__field--publish-month">
          <span className="material-library-toolbar__label">笔记发布月份</span>
          <MaterialLibraryMultiSelect
            values={filters.publishMonth}
            options={publishMonthOptions}
            onChange={(value) => onFilterChange('publishMonth', value)}
          />
        </div>

        <div className="material-library-toolbar__field material-library-toolbar__field--date-range">
          <MaterialLibraryMonthRangePicker
            label="统计区间"
            startMonth={filters.startMonth}
            endMonth={filters.endMonth}
            minMonth={window?.availableStartMonth}
            maxMonth={window?.availableEndMonth}
            onApply={({ startMonth, endMonth }) => {
              onFilterChange('startMonth', startMonth)
              onFilterChange('endMonth', endMonth)
            }}
          />
        </div>
      </div>
    </section>
  )
}

function formatPublishMonthLabel(value: string) {
  if (!value || value.length < 7) {
    return '--'
  }

  const [year, month] = value.split('-')
  return `${year}年${month.padStart(2, '0')}月`
}
