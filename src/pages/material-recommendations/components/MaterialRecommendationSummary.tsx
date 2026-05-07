import type { MaterialRecommendationSummary as SummaryType } from '../types'

interface MaterialRecommendationSummaryProps {
  summary: SummaryType
}

export default function MaterialRecommendationSummary({
  summary,
}: MaterialRecommendationSummaryProps) {
  const totalSuggestions = summary.stopSuggestionCount + summary.retrySuggestionCount
  const cards = [
    {
      label: '建议停投',
      value: summary.stopSuggestionCount,
      caption: '当前指标触发停投审查',
      tone: 'stop',
    },
    {
      label: '建议上线',
      value: summary.retrySuggestionCount,
      caption: '当前指标触发上线审查',
      tone: 'retry',
    },
    {
      label: '高优先级',
      value: summary.highPrioritySuggestionCount,
      caption: '进入今日第一处理顺位',
      tone: 'priority',
    },
    {
      label: '建议合计',
      value: totalSuggestions,
      caption: '仅作人工决策辅助',
      tone: 'neutral',
    },
  ]

  return (
    <section className="material-recommendations-summary">
      {cards.map((card) => (
        <article
          key={card.label}
          className={`material-recommendations-summary__card material-recommendations-summary__card--${card.tone}`}
        >
          <div className="material-recommendations-summary__label">{card.label}</div>
          <div className="material-recommendations-summary__value">{card.value}</div>
          <div className="material-recommendations-summary__caption">{card.caption}</div>
        </article>
      ))}
    </section>
  )
}
