import MaterialLibraryOverviewModal from './components/MaterialLibraryOverviewModal'
import MaterialLibraryTable from './components/MaterialLibraryTable'
import MaterialLibraryToolbar from './components/MaterialLibraryToolbar'
import { useMaterialLibraryPage } from './hooks/useMaterialLibraryPage'
import './styles/material-library.css'

function MaterialLibraryPage() {
  const {
    filters,
    window,
    filterOptions,
    totalRows,
    modules,
    loading,
    errorMessage,
    typeDrawerTarget,
    expandedModuleKeys,
    selectedMetricKeys,
    defaultScheme,
    customSchemes,
    activeSchemeId,
    activeSchemeName,
    activeSchemeSource,
    updateFilter,
    toggleModule,
    openTypeModal,
    closeTypeModal,
    reload,
    applyMetricScheme,
    applyTemporaryMetricScheme,
    createMetricScheme,
    overwriteMetricScheme,
    deleteMetricScheme,
  } = useMaterialLibraryPage()

  const isWorkbenchOpen = typeDrawerTarget !== null

  return (
    <div
      className={[
        'material-library-page',
        isWorkbenchOpen ? 'material-library-page--workbench' : 'material-library-page--table',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="material-library-page__top">
        <section className="material-library-hero">
          <div className="material-library-hero__headline">
            <h1 className="material-library-hero__title">素材类型分析</h1>
            <p className="material-library-hero__caption">
              按模块、类型和月份查看素材表现。
            </p>
          </div>

          <div className="material-library-hero__summary">
            <span>共 {totalRows} 条素材</span>
            <span>当前方案：{activeSchemeName}</span>
          </div>
        </section>

        <MaterialLibraryToolbar
          filters={filters}
          window={window}
          filterOptions={filterOptions}
          onFilterChange={updateFilter}
        />
      </div>

      <div
        className={[
          'material-library-page__body',
          isWorkbenchOpen
            ? 'material-library-page__body--workbench'
            : 'material-library-page__body--table',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {isWorkbenchOpen ? (
          <MaterialLibraryOverviewModal
            target={typeDrawerTarget}
            startMonth={filters.startMonth}
            endMonth={filters.endMonth}
            publishMonth={filters.publishMonth}
            onClose={closeTypeModal}
            onReloadPage={reload}
          />
        ) : loading && modules.length === 0 ? (
          <section className="material-library-panel">
            <div className="material-library-state">素材类型分析数据加载中...</div>
          </section>
        ) : errorMessage && modules.length === 0 ? (
          <section className="material-library-panel">
            <div className="material-library-state">{errorMessage}</div>
          </section>
        ) : modules.length === 0 ? (
          <section className="material-library-panel">
            <div className="material-library-state">当前窗口下暂无可分析素材。</div>
          </section>
        ) : (
          <MaterialLibraryTable
            modules={modules}
            totalRows={totalRows}
            monthWindow={window?.months ?? []}
            visibleMetricKeys={selectedMetricKeys}
            defaultMetricScheme={defaultScheme}
            customMetricSchemes={customSchemes}
            activeMetricSchemeId={activeSchemeId}
            activeMetricSchemeName={activeSchemeName}
            activeMetricSchemeSource={activeSchemeSource}
            expandedModuleKeys={expandedModuleKeys}
            onToggleModule={toggleModule}
            onApplyMetricScheme={applyMetricScheme}
            onApplyTemporaryMetricScheme={applyTemporaryMetricScheme}
            onCreateMetricScheme={createMetricScheme}
            onOverwriteMetricScheme={overwriteMetricScheme}
            onDeleteMetricScheme={deleteMetricScheme}
            onOpenTypeDrawer={openTypeModal}
          />
        )}
      </div>
    </div>
  )
}

export default MaterialLibraryPage
