import './styles/dashboard.css'
import DashboardDetailSection from './components/DashboardDetailSection'
import DashboardFilterSection from './components/DashboardFilterSection'
import DashboardSummarySection from './components/DashboardSummarySection'
import { useDashboardState } from './hooks/useDashboardState'

function DashboardPage() {
  const {
    selectedType,
    selectedModule,
    typeOptions,
    dateRange,
    selectedSummaryMetrics,
    selectedDetailMetrics,
    comparePeriod,
    expandedTypeKey,
    summaryCards,
    detailBlocks,
    metaLoading,
    summaryLoading,
    detailLoading,
    errorMessage,
    handleTypeChange,
    handleModuleChange,
    handleDateRangeChange,
    handleSummaryMetricsChange,
    handleDetailMetricsChange,
    handleComparePeriodChange,
    handleToggleType,
  } = useDashboardState()

  return (
    <div className="dashboard-page__root">
      <section className="dashboard-page__page-header">
        <div className="dashboard-page__page-title-wrap">
          <h1 className="dashboard-page__page-title">数据分析</h1>
          {metaLoading ? (
            <p className="dashboard-page__status-note">筛选维度加载中...</p>
          ) : null}
          {errorMessage ? (
            <p className="dashboard-page__status-note dashboard-page__status-note--error">
              {errorMessage}
            </p>
          ) : null}
        </div>
      </section>

      <DashboardFilterSection
        selectedType={selectedType}
        selectedModule={selectedModule}
        typeOptions={typeOptions}
        dateRange={dateRange}
        comparePeriod={comparePeriod}
        onTypeChange={handleTypeChange}
        onModuleChange={handleModuleChange}
        onDateRangeChange={handleDateRangeChange}
        onComparePeriodChange={handleComparePeriodChange}
      />

      {summaryLoading && summaryCards.length === 0 ? (
        <p className="dashboard-page__status-note dashboard-page__status-note--summary">
          摘要加载中...
        </p>
      ) : null}
      <DashboardSummarySection
        cards={summaryCards}
        selectedMetrics={selectedSummaryMetrics}
        onMetricsChange={handleSummaryMetricsChange}
      />

      {detailLoading && detailBlocks.length === 0 ? (
        <p className="dashboard-page__status-note dashboard-page__status-note--detail">
          明细加载中...
        </p>
      ) : null}
      <DashboardDetailSection
        blocks={detailBlocks}
        selectedMetrics={selectedDetailMetrics}
        expandedTypeKey={expandedTypeKey}
        onMetricsChange={handleDetailMetricsChange}
        onToggleType={handleToggleType}
      />
    </div>
  )
}

export default DashboardPage
