import KpiProgressFilters from './components/KpiProgressFilters'
import KpiProgressTable from './components/KpiProgressTable'
import KpiTargetForm from './components/KpiTargetForm'
import KpiTargetTable from './components/KpiTargetTable'
import { useKpiProgressPage } from './hooks/useKpiProgressPage'
import './styles/kpi-progress.css'

function KpiProgressPage() {
  const {
    filters,
    targetsPayload,
    progressPayload,
    draft,
    loading,
    saving,
    errorMessage,
    updateFilter,
    updateDraft,
    saveTarget,
    removeTarget,
    reload,
  } = useKpiProgressPage()

  return (
    <div className="kpi-progress-page">
      <section className="kpi-progress-hero">
        <div className="kpi-progress-hero__eyebrow">Monthly KPI</div>
        <h1 className="kpi-progress-hero__title">KPI完成度</h1>
        <p className="kpi-progress-hero__desc">
          管理月度 KPI 目标，并按现有 dashboard 口径回算实际完成度。
        </p>
      </section>

      <KpiProgressFilters
        filters={filters}
        targetsPayload={targetsPayload}
        onFilterChange={updateFilter}
        onReload={reload}
      />

      {loading ? (
        <section className="kpi-progress-panel">
          <div className="kpi-progress-state">KPI 数据加载中...</div>
        </section>
      ) : errorMessage ? (
        <section className="kpi-progress-panel">
          <div className="kpi-progress-state">{errorMessage}</div>
        </section>
      ) : (
        <>
          <KpiTargetForm
            draft={draft}
            targetsPayload={targetsPayload}
            saving={saving}
            onDraftChange={updateDraft}
            onSave={saveTarget}
          />
          <KpiTargetTable
            items={targetsPayload.items}
            saving={saving}
            onDelete={removeTarget}
          />
          <KpiProgressTable payload={progressPayload} />
        </>
      )}
    </div>
  )
}

export default KpiProgressPage
