import type { SummaryCardItem } from '../types'

type OverviewSummarySectionProps = {
  items: SummaryCardItem[]
}

function OverviewSummarySection({ items }: OverviewSummarySectionProps) {
  return (
    <section className="overview-panel">
      <div className="overview-section-heading">
        <div>
          <h2 className="overview-section-heading__title">核心概览</h2>
        </div>
      </div>

      <div className="overview-summary-grid">
        {items.map((item) => (
          <article
            key={item.key}
            className={`overview-summary-card overview-summary-card--${item.tone}`}
          >
            <span className="overview-summary-card__label">{item.label}</span>
            <strong className="overview-summary-card__value">{item.value}</strong>
          </article>
        ))}
      </div>
    </section>
  )
}

export default OverviewSummarySection
