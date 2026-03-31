import './styles/dashboard.css'
import DashboardDetailSection from './components/DashboardDetailSection'
import DashboardFilterSection from './components/DashboardFilterSection'
import DashboardSummarySection from './components/DashboardSummarySection'
import { useDashboardState } from './hooks/useDashboardState'

function DashboardPage() {
  const {
    selectedType,
    selectedModule,
    dateRange,
    selectedSummaryMetrics,
    selectedDetailMetrics,
    comparePeriod,
    expandedTypeKey,
    summaryCards,
    detailBlocks,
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
        </div>
      </section>

      <DashboardFilterSection
        selectedType={selectedType}
        selectedModule={selectedModule}
        dateRange={dateRange}
        onTypeChange={handleTypeChange}
        onModuleChange={handleModuleChange}
        onDateRangeChange={handleDateRangeChange}
      />

      <DashboardSummarySection
        cards={summaryCards}
        selectedMetrics={selectedSummaryMetrics}
        onMetricsChange={handleSummaryMetricsChange}
      />

      <DashboardDetailSection
        blocks={detailBlocks}
        selectedMetrics={selectedDetailMetrics}
        comparePeriod={comparePeriod}
        expandedTypeKey={expandedTypeKey}
        onMetricsChange={handleDetailMetricsChange}
        onComparePeriodChange={handleComparePeriodChange}
        onToggleType={handleToggleType}
      />
    </div>
  )
}

export default DashboardPage