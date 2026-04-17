import OverviewDetailDrawer from './components/OverviewDetailDrawer'
import OverviewFilters from './components/OverviewFilters'
import OverviewMaterialsTable from './components/OverviewMaterialsTable'
import OverviewPageHeader from './components/OverviewPageHeader'
import { useOverviewPage } from './hooks/useOverviewPage'
import './styles/overview.css'

function OverviewPage() {
  const {
    filters,
    loading,
    errorMessage,
    materials,
    totalMaterials,
    currentPage,
    pageCount,
    pageSize,
    defaultMetricScheme,
    customMetricSchemes,
    activeMetricSchemeId,
    activeMetricSchemeName,
    activeMetricSchemeSource,
    selectedMetricKeys,
    selectedCanonicalMaterialName,
    selectedMaterialPreview,
    materialDetail,
    detailLoading,
    detailErrorMessage,
    typeOptions,
    moduleOptions,
    updateFilter,
    updateDateRange,
    updateJudgmentDate,
    updateSort,
    applyMetricScheme,
    applyTemporaryMetricScheme,
    createMetricScheme,
    overwriteMetricScheme,
    deleteMetricScheme,
    sortState,
    resetFilters,
    openDetail,
    closeDetail,
    retry,
    retryDetail,
    goToPage,
  } = useOverviewPage()
  const isWorkbenchOpen = selectedCanonicalMaterialName !== null

  return (
      <div
        className={[
          'overview-page',
          isWorkbenchOpen ? 'overview-page--workbench' : 'overview-page--table',
        ]
          .filter(Boolean)
          .join(' ')}
    >
      <div className="overview-page__top">
        <OverviewPageHeader totalMaterials={totalMaterials} />

        <OverviewFilters
          filters={filters}
          typeOptions={typeOptions}
          moduleOptions={moduleOptions}
          onFilterChange={updateFilter}
          onDateRangeChange={updateDateRange}
          onJudgmentDateChange={updateJudgmentDate}
          onReset={resetFilters}
          onQuery={retry}
        />
      </div>

      <div
        className={[
          'overview-page__body',
          isWorkbenchOpen ? 'overview-page__body--workbench' : 'overview-page__body--table',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {loading ? (
          <section className="overview-loading-panel">
            <p className="overview-loading-panel__text">素材数据加载中...</p>
          </section>
        ) : errorMessage ? (
          <section className="overview-panel">
            <div className="overview-state-panel overview-state-panel--error">
              <h2 className="overview-panel__title">加载失败</h2>
              <p className="overview-state-panel__text">{errorMessage}</p>
              <button
                type="button"
                className="overview-link-button"
                onClick={retry}
              >
                重新加载
              </button>
            </div>
          </section>
        ) : materials.length === 0 ? (
          <section className="overview-panel">
            <div className="overview-state-panel">
              <h2 className="overview-panel__title">暂无素材数据</h2>
              <p className="overview-state-panel__text">
                当前筛选条件下没有找到匹配素材，请调整日期、类型、模块或关键词。
              </p>
            </div>
          </section>
        ) : isWorkbenchOpen ? (
          <OverviewDetailDrawer
            filters={filters}
            materials={materials}
            totalRows={totalMaterials}
            currentPage={currentPage}
            pageCount={pageCount}
            pageSize={pageSize}
            selectedCanonicalMaterialName={selectedCanonicalMaterialName}
            materialPreview={selectedMaterialPreview}
            material={materialDetail}
            detailLoading={detailLoading}
            detailErrorMessage={detailErrorMessage}
            onSelect={openDetail}
            onPageChange={goToPage}
            onRetry={retryDetail}
            onClose={closeDetail}
          />
        ) : (
          <OverviewMaterialsTable
            materials={materials}
            totalRows={totalMaterials}
            currentPage={currentPage}
            pageCount={pageCount}
            pageSize={pageSize}
            sortState={sortState}
            selectedMetricKeys={selectedMetricKeys}
            defaultMetricScheme={defaultMetricScheme}
            customMetricSchemes={customMetricSchemes}
            activeMetricSchemeId={activeMetricSchemeId}
            activeMetricSchemeName={activeMetricSchemeName}
            activeMetricSchemeSource={activeMetricSchemeSource}
            selectedCanonicalMaterialName={selectedCanonicalMaterialName}
            onSelect={openDetail}
            onSortChange={updateSort}
            onPageChange={goToPage}
            onApplyMetricScheme={applyMetricScheme}
            onApplyTemporaryMetricScheme={applyTemporaryMetricScheme}
            onCreateMetricScheme={createMetricScheme}
            onOverwriteMetricScheme={overwriteMetricScheme}
            onDeleteMetricScheme={deleteMetricScheme}
          />
        )}
      </div>
    </div>
  )
}

export default OverviewPage
