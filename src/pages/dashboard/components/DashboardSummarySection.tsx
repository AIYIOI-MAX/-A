import DashboardMetricPicker from './DashboardMetricPicker'
import {
  dashboardFormatPageDiffValue,
  dashboardFormatPageMetricValue,
  dashboardFormatRate,
  dashboardGetMetricOption,
  dashboardIsPageCompactCurrencyMetric,
  dashboardGetTrendClassName,
} from '../utils/dashboardMetric'
import type { DashboardMetricKey, DashboardSummaryCardData } from '../types'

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
          <h2 className="dashboard-page__section-title">{'\u6307\u6807\u603b\u89c8'}</h2>
        </div>

        <DashboardMetricPicker
          title={'\u6458\u8981\u6307\u6807\u7b5b\u9009'}
          selectedMetrics={selectedMetrics}
          onConfirm={onMetricsChange}
        />
      </div>

      <div className="dashboard-page__summary-grid">
        {cards.map((card) => {
          const metric = dashboardGetMetricOption(card.metricKey)
          const isCompactCurrencyMetric = dashboardIsPageCompactCurrencyMetric(card.metricKey)
          const summaryValueClassName = [
            'dashboard-page__summary-value',
            isCompactCurrencyMetric ? 'dashboard-page__summary-value--amount' : '',
            metric.key === 'roi' ? 'dashboard-page__summary-value--ratio' : '',
            !isCompactCurrencyMetric && metric.key !== 'roi'
              ? 'dashboard-page__summary-value--count'
              : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <div key={card.metricKey} className="dashboard-page__summary-card">
              <div className="dashboard-page__summary-head">
                <span aria-hidden="true" className="dashboard-page__summary-eyebrow" />
                <div className="dashboard-page__summary-label">{metric.label}</div>
              </div>

              <div className="dashboard-page__summary-body">
                <div className={summaryValueClassName}>
                  {dashboardFormatPageMetricValue(card.metricKey, card.current)}
                </div>
              </div>

              <div className="dashboard-page__summary-foot">
                <div className="dashboard-page__summary-meta">
                  <span className="dashboard-page__summary-meta-key">{'\u5dee\u503c'}</span>
                  <span
                    className={`dashboard-page__summary-meta-value ${
                      isCompactCurrencyMetric
                        ? 'dashboard-page__summary-meta-value--amount'
                        : ''
                    } ${dashboardGetTrendClassName(card.diff)}`}
                  >
                    {dashboardFormatPageDiffValue(card.metricKey, card.diff)}
                  </span>
                </div>

                <div className="dashboard-page__summary-meta">
                  <span className="dashboard-page__summary-meta-key">{'\u73af\u6bd4'}</span>
                  <span
                    className={`dashboard-page__summary-meta-value ${dashboardGetTrendClassName(card.diffRate)}`}
                  >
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
