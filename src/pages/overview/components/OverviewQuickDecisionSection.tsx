import type { OverviewShortcutKey, QuickDecisionItem } from '../types'

type OverviewQuickDecisionSectionProps = {
  items: QuickDecisionItem[]
  onSelect: (shortcut: OverviewShortcutKey) => void
}

function OverviewQuickDecisionSection({
  items,
  onSelect,
}: OverviewQuickDecisionSectionProps) {
  return (
    <section className="overview-panel">
      <div className="overview-section-heading">
        <div>
          <h2 className="overview-section-heading__title">快捷入口</h2>
        </div>
      </div>

      <div className="overview-quick-grid">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`overview-quick-card ${item.active ? 'is-active' : ''}`}
            onClick={() => onSelect(item.key)}
          >
            <div className="overview-quick-card__top">
              <span className="overview-quick-card__label">{item.label}</span>
              <strong className="overview-quick-card__count">{item.count}</strong>
            </div>
            <p className="overview-quick-card__description">{item.description}</p>
          </button>
        ))}
      </div>
    </section>
  )
}

export default OverviewQuickDecisionSection
