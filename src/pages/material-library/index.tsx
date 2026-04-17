import MaterialLibraryPagination from './components/MaterialLibraryPagination'
import MaterialLibraryTable from './components/MaterialLibraryTable'
import MaterialLibraryToolbar from './components/MaterialLibraryToolbar'
import { useMaterialLibraryPage } from './hooks/useMaterialLibraryPage'
import './styles/material-library.css'

function MaterialLibraryPage() {
  const {
    filters,
    items,
    filterOptions,
    pagination,
    loading,
    saving,
    errorMessage,
    dirtyCount,
    updateFilter,
    updateDraft,
    resetFilters,
    saveRow,
    saveAll,
    reload,
  } = useMaterialLibraryPage()

  return (
    <div className="material-library-page">
      <section className="material-library-hero">
        <div>
          <div className="material-library-hero__eyebrow">Material Library</div>
          <h1 className="material-library-hero__title">素材分类录入</h1>
          <p className="material-library-hero__desc">
            基于现有素材快照维护剪辑、文案、人工类型与备注，支持单行保存和批量保存。
          </p>
        </div>
      </section>

      <MaterialLibraryToolbar
        filters={filters}
        filterOptions={filterOptions}
        dirtyCount={dirtyCount}
        saving={saving}
        onFilterChange={updateFilter}
        onReset={resetFilters}
        onSaveAll={saveAll}
        onReload={reload}
      />

      {loading ? (
        <section className="material-library-panel">
          <div className="material-library-state">素材分类数据加载中...</div>
        </section>
      ) : errorMessage ? (
        <section className="material-library-panel">
          <div className="material-library-state">{errorMessage}</div>
        </section>
      ) : items.length === 0 ? (
        <section className="material-library-panel">
          <div className="material-library-state">当前筛选条件下没有可维护素材。</div>
        </section>
      ) : (
        <>
          <MaterialLibraryTable
            items={items}
            saving={saving}
            onChange={updateDraft}
            onSaveRow={saveRow}
          />
          <MaterialLibraryPagination
            page={pagination.page}
            pageCount={pagination.pageCount}
            total={pagination.total}
            onPageChange={(page) => updateFilter('page', page)}
          />
        </>
      )}
    </div>
  )
}

export default MaterialLibraryPage
