import DashboardMetricPicker from './DashboardMetricPicker'
import {
  dashboardFormatDiffValue,
  dashboardFormatMetricValue,
  dashboardFormatRate,
} from '../utils/dashboardMetric'
import type { DashboardMetricKey, DashboardSummaryCardData } from '../types'
import { dashboardGetMetricOption } from '../utils/dashboardMetric'

interface DashboardSummarySectionProps {
  cards: DashboardSummaryCardData[]
  selectedMetrics: DashboardMetricKey[]
  onMetricsChange: (metrics: DashboardMetricKey[]) => void
}

function DashboardSummarySection({
  cards,
  selectedMetrics,
  onMetricsChange,
}: DashboardSummarySectionProps) {
  return (
    <section className="dashboard-page__section dashboard-page__section--summary">
      <div className="dashboard-page__section-head">
        <div className="dashboard-page__section-heading-wrap">
          <h2 className="dashboard-page__section-title">指标总览</h2>
        </div>

        <DashboardMetricPicker
          title="指标筛选"
          selectedMetrics={selectedMetrics}
          onConfirm={onMetricsChange}
        />
      </div>

      <div className="dashboard-page__summary-grid">
        {cards.map((card) => {
          const metric = dashboardGetMetricOption(card.metricKey)

          return (
            <div key={card.metricKey} className="dashboard-page__summary-card">
              <div className="dashboard-page__summary-label">{metric.label}</div>

              <div className="dashboard-page__summary-value">
                {dashboardFormatMetricValue(card.metricKey, card.current)}
              </div>

              <div className="dashboard-page__summary-foot">
                <div className="dashboard-page__summary-meta">
                  <span className="dashboard-page__summary-meta-key">差值</span>
                  <span className="dashboard-page__summary-meta-value">
                    {dashboardFormatDiffValue(card.metricKey, card.diff)}
                  </span>
                </div>

                <div className="dashboard-page__summary-meta">
                  <span className="dashboard-page__summary-meta-key">环比</span>
                  <span className="dashboard-page__summary-meta-value">
                    {dashboardFormatRate(card.diffRate)}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default DashboardSummarySection