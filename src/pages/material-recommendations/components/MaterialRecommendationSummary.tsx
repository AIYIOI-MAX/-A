import type { MaterialRecommendationSummary as SummaryType } from '../types'

interface MaterialRecommendationSummaryProps {
  summary: SummaryType
}

export default function MaterialRecommendationSummary({
  summary,
}: MaterialRecommendationSummaryProps) {
  const cards = [
    { label: '建议停投数', value: summary.stopSuggestionCount },
    { label: '建议复投数', value: summary.retrySuggestionCount },
    { label: '高优先级建议数', value: summary.highPrioritySuggestionCount },
  ]

  return (
    <section className="material-recommendations-summary">
      {cards.map((card) => (
        <article key={card.label} className="material-recommendations-summary__card">
          <div className="material-recommendations-summary__label">{card.label}</div>
          <div className="material-recommendations-summary__value">{card.value}</div>
        </article>
      ))}
    </section>
  )
}
