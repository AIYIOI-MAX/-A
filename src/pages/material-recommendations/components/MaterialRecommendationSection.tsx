import type { MaterialRecommendationItem, MaterialRecommendationsFilters } from '../types'
import {
  buildOverviewQueryString,
  formatRecommendationNumber,
} from '../utils/format'

interface MaterialRecommendationSectionProps {
  eyebrow: string
  title: string
  description: string
  items: MaterialRecommendationItem[]
  filters: MaterialRecommendationsFilters
  onOpenOverview: (href: string) => void
  panelClassName?: string
}

export default function MaterialRecommendationSection({
  eyebrow,
  title,
  description,
  items,
  filters,
  onOpenOverview,
  panelClassName,
}: MaterialRecommendationSectionProps) {
  return (
    <section
      className={['material-recommendations-panel', panelClassName ?? '']
        .filter(Boolean)
        .join(' ')}
    >
      <div className="material-recommendations-panel__header">
        <div>
          <div className="material-recommendations-panel__eyebrow">{eyebrow}</div>
          <h2 className="material-recommendations-panel__title">{title}</h2>
          <p className="material-recommendations-panel__desc">{description}</p>
        </div>
        <div className="material-recommendations-panel__count">{items.length} 条</div>
      </div>

      {items.length === 0 ? (
        <div className="material-recommendations-empty">当前条件下没有建议记录。</div>
      ) : (
        <div className="material-recommendations-list">
          {items.map((item) => (
            <article key={item.canonicalMaterialName} className="material-recommendations-card">
              <div className="material-recommendations-card__top">
                <div>
                  <div className="material-recommendations-card__title">
                    {item.primaryMaterialName}
                  </div>
                  <div className="material-recommendations-card__meta">
                    {item.typeName || '--'} / {item.moduleName || '--'}
                  </div>
                </div>
                <div
                  className={[
                    'material-recommendations-badge',
                    item.isHighPriority ? 'is-priority' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {item.isHighPriority ? '高优先级' : '建议'}
                </div>
              </div>

              <div className="material-recommendations-metrics">
                <span>状态 {item.status || '--'}</span>
                <span>标签 {item.tag || '--'}</span>
                <span>评分 {formatRecommendationNumber(item.finalScore, 0)}</span>
                <span>消耗 {formatRecommendationNumber(item.spend, 0)}</span>
                <span>私信留资 {formatRecommendationNumber(item.messageLead, 0)}</span>
                <span>有效留资 {formatRecommendationNumber(item.validLead, 0)}</span>
                <span>初诊到诊 {formatRecommendationNumber(item.firstVisit, 0)}</span>
                <span>ROI {formatRecommendationNumber(item.roi, 2)}</span>
              </div>

              <div className="material-recommendations-card__reason">
                <strong>{item.decisionAction || '建议结论'}</strong>
                <p>{item.suggestionReason}</p>
              </div>

              <div className="material-recommendations-card__actions">
                <button
                  type="button"
                  className="material-recommendations-primary-button"
                  onClick={() => onOpenOverview(buildOverviewQueryString(item, filters))}
                >
                  去素材决策页查看
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
