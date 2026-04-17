import type { ChangeEvent } from 'react'
import { MATERIAL_LIBRARY_PAGE_SIZE_OPTIONS } from '../constants'
import type { MaterialLibraryFilters, MaterialLibraryFilterOptions } from '../types'

interface MaterialLibraryToolbarProps {
  filters: MaterialLibraryFilters
  filterOptions: MaterialLibraryFilterOptions
  dirtyCount: number
  saving: boolean
  onFilterChange: <Key extends keyof MaterialLibraryFilters>(
    key: Key,
    value: MaterialLibraryFilters[Key],
  ) => void
  onReset: () => void
  onSaveAll: () => void
  onReload: () => void
}

export default function MaterialLibraryToolbar({
  filters,
  filterOptions,
  dirtyCount,
  saving,
  onFilterChange,
  onReset,
  onSaveAll,
  onReload,
}: MaterialLibraryToolbarProps) {
  function handleTextChange(event: ChangeEvent<HTMLInputElement>) {
    onFilterChange('keyword', event.target.value)
  }

  function handlePageSizeChange(event: ChangeEvent<HTMLSelectElement>) {
    onFilterChange('pageSize', Number(event.target.value))
  }

  return (
    <section className="material-library-toolbar">
      <div className="material-library-toolbar__grid">
        <label className="material-library-toolbar__field">
          <span className="material-library-toolbar__label">关键词</span>
          <input
            className="material-library-input"
            value={filters.keyword}
            onChange={handleTextChange}
            placeholder="搜索素材名 / 原始名 / 素材 ID"
          />
        </label>

        <label className="material-library-toolbar__field">
          <span className="material-library-toolbar__label">原始类型</span>
          <select
            className="material-library-select"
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

        <label className="material-library-toolbar__field">
          <span className="material-library-toolbar__label">原始模块</span>
          <select
            className="material-library-select"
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

        <label className="material-library-toolbar__field">
          <span className="material-library-toolbar__label">维护状态</span>
          <select
            className="material-library-select"
            value={filters.maintenanceStatus}
            onChange={(event) =>
              onFilterChange('maintenanceStatus', event.target.value as MaterialLibraryFilters['maintenanceStatus'])
            }
          >
            {filterOptions.maintenanceStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="material-library-toolbar__field material-library-toolbar__field--compact">
          <span className="material-library-toolbar__label">每页条数</span>
          <select
            className="material-library-select"
            value={String(filters.pageSize)}
            onChange={handlePageSizeChange}
          >
            {MATERIAL_LIBRARY_PAGE_SIZE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="material-library-toolbar__actions">
        <span className="material-library-toolbar__hint">待保存 {dirtyCount} 条</span>
        <button type="button" className="material-library-secondary-button" onClick={onReload}>
          刷新
        </button>
        <button type="button" className="material-library-secondary-button" onClick={onReset}>
          重置
        </button>
        <button
          type="button"
          className="material-library-primary-button"
          onClick={onSaveAll}
          disabled={saving || dirtyCount === 0}
        >
          {saving ? '保存中...' : '批量保存'}
        </button>
      </div>
    </section>
  )
}
