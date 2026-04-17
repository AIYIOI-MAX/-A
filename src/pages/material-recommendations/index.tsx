import { useNavigate } from 'react-router-dom'
import MaterialRecommendationFilters from './components/MaterialRecommendationFilters'
import MaterialRecommendationSection from './components/MaterialRecommendationSection'
import MaterialRecommendationSummary from './components/MaterialRecommendationSummary'
import { useMaterialRecommendationsPage } from './hooks/useMaterialRecommendationsPage'
import './styles/material-recommendations.css'

function MaterialRecommendationsPage() {
  const navigate = useNavigate()
  const {
    filters,
    filterOptions,
    data,
    loading,
    errorMessage,
    updateFilter,
    updateDateRange,
    reload,
  } = useMaterialRecommendationsPage()

  return (
    <div className="material-recommendations-page">
      <section className="material-recommendations-hero">
        <div className="material-recommendations-hero__eyebrow">Recommendation Center</div>
        <h1 className="material-recommendations-hero__title">素材投放建议</h1>
        <p className="material-recommendations-hero__desc">
          左侧聚焦仍在投放的素材，右侧聚焦已停投素材，方便一眼看完整体投放状态。
        </p>
      </section>

      <MaterialRecommendationFilters
        filters={filters}
        filterOptions={filterOptions}
        onDateRangeChange={updateDateRange}
        onFilterChange={updateFilter}
        onReload={reload}
      />

      {loading ? (
        <section className="material-recommendations-panel">
          <div className="material-recommendations-state">素材投放建议加载中...</div>
        </section>
      ) : errorMessage ? (
        <section className="material-recommendations-panel">
          <div className="material-recommendations-state">{errorMessage}</div>
        </section>
      ) : (
        <>
          <MaterialRecommendationSummary summary={data.summary} />

          <div className="material-recommendations-columns">
            <MaterialRecommendationSection
              eyebrow="在投素材"
              title="低分停投建议"
              description="当前仍在投放，但评分偏低或结论明确建议收缩 / 停投。"
              items={data.stopSuggestions}
              filters={filters}
              onOpenOverview={(href) => navigate(href)}
              panelClassName="material-recommendations-panel--online"
            />

            <MaterialRecommendationSection
              eyebrow="停投素材"
              title="复投观察建议"
              description="当前已停投，但历史表现仍有回收空间，适合做复投验证。"
              items={data.retrySuggestions}
              filters={filters}
              onOpenOverview={(href) => navigate(href)}
              panelClassName="material-recommendations-panel--offline"
            />
          </div>
        </>
      )}
    </div>
  )
}

export default MaterialRecommendationsPage
