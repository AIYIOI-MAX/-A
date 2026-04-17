import type { AccountOperationsSummary as SummaryType } from '../types'
import { formatAccountOperationsNumber } from '../utils/format'

interface AccountOperationsSummaryProps {
  summary: SummaryType
}

export default function AccountOperationsSummary({
  summary,
}: AccountOperationsSummaryProps) {
  const suffix = summary.latestDate ? `（${summary.latestDate}）` : ''
  const cards = [
    { label: `区间末日新增计划${suffix}`, value: summary.latestNewPlanCount },
    { label: `区间末日下线计划${suffix}`, value: summary.latestOfflinePlanCount },
    { label: '区间计划事件数', value: summary.rangePlanEventCount },
    { label: '区间新素材条数', value: summary.rangeNewMaterialRowCount },
    { label: '区间老素材条数', value: summary.rangeOldMaterialRowCount },
  ]

  return (
    <section className="account-operations-summary">
      {cards.map((card) => (
        <article key={card.label} className="account-operations-summary__card">
          <div className="account-operations-summary__label">{card.label}</div>
          <div className="account-operations-summary__value">
            {formatAccountOperationsNumber(card.value)}
          </div>
        </article>
      ))}
    </section>
  )
}
