import {
  getActionLabel,
  getRecommendationReason,
  getTaskGroupLabel,
  type MaterialRecommendationQueueEntry,
  type RecommendationEvidenceTab,
  type RecommendationMetricView,
} from '../viewModel'

interface MaterialRecommendationDetailDrawerProps {
  entry: MaterialRecommendationQueueEntry | null
  index: number
  total: number
  scopeLabel: string
  onCopyEntry: (entry: MaterialRecommendationQueueEntry) => void
  onNext: () => void
  onPrevious: () => void
  activeTab: RecommendationEvidenceTab
  onActiveTabChange: (tab: RecommendationEvidenceTab) => void
  variant?: 'panel' | 'page'
}

const BASE_EVIDENCE_TABS: { value: RecommendationEvidenceTab; label: string }[] = [
  { value: 'reason', label: '判断重点' },
  { value: 'chain', label: '链路证据' },
  { value: 'profile', label: '素材档案' },
]

function getMaterialInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || 'M'
}

function getLiveTone(entry: MaterialRecommendationQueueEntry) {
  if (entry.needsReview) {
    return 'review'
  }

  if (entry.relatedItem) {
    return 'linked'
  }

  if (entry.item.isHighPriority) {
    return 'priority'
  }

  return entry.actionKind
}

function getEvidenceTabs(entry: MaterialRecommendationQueueEntry) {
  if (!entry.relatedItem) {
    return BASE_EVIDENCE_TABS
  }

  return [...BASE_EVIDENCE_TABS, { value: 'duplicate' as const, label: '重复命中' }]
}

function getResolvedActiveTab(
  entry: MaterialRecommendationQueueEntry,
  activeTab: RecommendationEvidenceTab,
) {
  return getEvidenceTabs(entry).some((tab) => tab.value === activeTab) ? activeTab : 'reason'
}

function getRelatedReason(entry: MaterialRecommendationQueueEntry) {
  return (
    entry.relatedItem?.suggestionReason?.trim()
    || entry.relatedItem?.decisionConclusion?.trim()
    || '另一条建议暂时没有完整依据，请结合当前素材指标一起核对。'
  )
}

function getPrimaryDecisionTitle(entry: MaterialRecommendationQueueEntry) {
  if (entry.needsReview) {
    return '先复核，暂不直接执行'
  }

  return entry.actionKind === 'stop' ? '建议停投，进入人工核对' : '建议上线，先小量验证'
}

function getPrimaryDecisionNote(entry: MaterialRecommendationQueueEntry) {
  return entry.reviewSummary || entry.executionNote
}

function getHeadlineQueueLabel(entry: MaterialRecommendationQueueEntry) {
  return entry.needsReview ? '先复核' : getTaskGroupLabel(entry.actionKind)
}

function renderMetricGrid(metrics: RecommendationMetricView[], compact = false) {
  return (
    <div
      className={[
        'material-recommendations-evidence__metrics',
        compact ? 'material-recommendations-evidence__metrics--compact' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {metrics.map((metric) => (
        <span
          key={metric.label}
          className={[
            metric.tone === 'strong' ? 'is-strong' : '',
            metric.tone === 'warning' ? 'is-warning' : '',
            metric.tone === 'muted' ? 'is-muted' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <em>{metric.label}</em>
          <strong
            className={[
              metric.tone === 'strong' ? 'is-strong' : '',
              metric.tone === 'warning' ? 'is-warning' : '',
              metric.tone === 'muted' ? 'is-muted' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {metric.value}
          </strong>
          {metric.note ? <small>{metric.note}</small> : null}
        </span>
      ))}
    </div>
  )
}

function renderChainStrip(entry: MaterialRecommendationQueueEntry) {
  return (
    <div className="material-recommendations-chain-strip" aria-label="链路快照">
      {entry.chainSteps.map((step) => (
        <div
          key={step.label}
          className={[
            'material-recommendations-chain-step',
            step.tone === 'warning' ? 'is-warning' : '',
            step.tone === 'muted' ? 'is-muted' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <em>{step.label}</em>
          <strong>{step.value}</strong>
          <small title={step.hint ? `${step.note} / ${step.hint}` : step.note}>
            {step.hint ? `${step.note} / ${step.hint}` : step.note}
          </small>
        </div>
      ))}
    </div>
  )
}

function renderDecisionCard(entry: MaterialRecommendationQueueEntry) {
  const reviewHint =
    entry.reviewPoints[0]
    || (entry.needsReview
      ? '先确认样本、归因和账户侧状态，再决定是否执行。'
      : '先按建议做人工核对，再进入执行动作。')
  const summaryBadges = entry.reviewBadges.length > 0 ? entry.reviewBadges.join(' / ') : '无明显阻断'

  return (
    <section className="material-recommendations-decision-card">
      <div className="material-recommendations-decision-card__head">
        <span className="material-recommendations-evidence__section-label">当前判断</span>
        <h3>{getPrimaryDecisionTitle(entry)}</h3>
        <strong className="material-recommendations-decision-card__handling">
          {entry.executionLabel}
        </strong>
        <p className="material-recommendations-decision-card__note">{getPrimaryDecisionNote(entry)}</p>
      </div>
      <p className="material-recommendations-decision-card__reason">{entry.conclusion}</p>
      <div className="material-recommendations-decision-card__facts">
        <div className="material-recommendations-decision-card__fact-group">
          <h4>优先证据</h4>
          {entry.primaryJudgementMetrics.map((metric) => (
            <span key={metric.label}>
              <em>{metric.label}</em>
              <strong>{metric.value}</strong>
              {metric.note ? <small>{metric.note}</small> : null}
            </span>
          ))}
        </div>
        <div className="material-recommendations-decision-card__fact-group">
          <h4>执行提示</h4>
          <span className="material-recommendations-decision-card__fact--wide">
            <em>{entry.needsReview ? '先复核' : '下一步'}</em>
            <strong>{entry.executionLabel}</strong>
            <small>{entry.executionNote}</small>
          </span>
          <span className="material-recommendations-decision-card__fact--wide">
            <em>重点提醒</em>
            <strong>{summaryBadges}</strong>
            <small>{reviewHint}</small>
          </span>
        </div>
        <div className="material-recommendations-decision-card__fact-group material-recommendations-decision-card__fact-group--quiet">
          <h4>基础情况</h4>
          {entry.decisionFacts.slice(2).map((fact) => (
            <span
              key={fact.label}
              className={fact.wide ? 'material-recommendations-decision-card__fact--wide' : ''}
            >
              <em>{fact.label}</em>
              <strong>{fact.value}</strong>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

function renderReasonTab(entry: MaterialRecommendationQueueEntry) {
  return (
    <>
      <section className="material-recommendations-evidence__section material-recommendations-evidence__section--primary">
        <div className="material-recommendations-evidence__section-titleline">
          <h3>为什么这样判断</h3>
          <span>先看结论，再看证据</span>
        </div>
        <p>{getRecommendationReason(entry)}</p>
        <div className="material-recommendations-evidence__section-gap">
          {renderMetricGrid(entry.primaryJudgementMetrics, true)}
        </div>
      </section>

      <section className="material-recommendations-evidence__section">
        <h3>{entry.needsReview ? '执行前必须确认' : '执行前核对'}</h3>
        <div className="material-recommendations-risk-list">
          {entry.riskItems.map((risk) => (
            <article
              key={`${risk.label}-${risk.message}`}
              className={[
                'material-recommendations-risk-item',
                `material-recommendations-risk-item--${risk.level}`,
              ].join(' ')}
            >
              <div>
                <strong>{risk.label}</strong>
                <p>{risk.message}</p>
              </div>
              <small>{risk.action}</small>
            </article>
          ))}
        </div>
        <div className="material-recommendations-evidence__section-gap">
          <ul className="material-recommendations-review-points material-recommendations-review-points--quiet">
            {entry.reviewPoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="material-recommendations-evidence__section material-recommendations-evidence__section--muted">
        <h3>复核后怎么处理</h3>
        <ul className="material-recommendations-review-points material-recommendations-review-points--quiet">
          {entry.resolutionRules.map((rule) => (
            <li key={`${rule.when}-${rule.then}`}>
              <strong>{rule.when}</strong>：{rule.then}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

function renderProfileTab(entry: MaterialRecommendationQueueEntry) {
  return (
    <>
      <section className="material-recommendations-evidence__section">
        <h3>素材档案</h3>
        <div className="material-recommendations-profile-grid">
          {entry.profileItems.map((field) => (
            <div
              key={field.label}
              className={field.wide ? 'material-recommendations-profile-grid__wide' : ''}
            >
              <span>{field.label}</span>
              <strong title={field.value}>{field.value}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="material-recommendations-evidence__section">
        <h3>判断结论</h3>
        <p>{entry.conclusion}</p>
      </section>
    </>
  )
}

function renderChainTab(entry: MaterialRecommendationQueueEntry) {
  return (
    <>
      <section className="material-recommendations-evidence__section material-recommendations-evidence__section--primary">
        <div className="material-recommendations-evidence__section-titleline">
          <h3>投放链路</h3>
          <span>只看证据，不在这里下结论</span>
        </div>
        {renderChainStrip(entry)}
      </section>

      <section className="material-recommendations-evidence__section material-recommendations-evidence__section--split">
        <div>
          <h3>转化效率</h3>
          {renderMetricGrid(entry.chainMetrics, true)}
        </div>
        <div>
          <h3>区间规模</h3>
          {renderMetricGrid(entry.evidenceMetrics)}
        </div>
      </section>
    </>
  )
}

function renderDuplicateTab(entry: MaterialRecommendationQueueEntry) {
  if (!entry.relatedItem || !entry.relatedActionKind) {
    return null
  }

  return (
    <section className="material-recommendations-evidence__section material-recommendations-evidence__section--related">
      <h3>重复命中提示</h3>
      <p>
        同一标准素材在当前数据中也命中
        {getActionLabel(entry.relatedActionKind)}
        ，两条建议都保留，核对时不要只看其中一路。
      </p>
      <div className="material-recommendations-evidence__related">
        <span>{getActionLabel(entry.relatedActionKind)}</span>
        <strong>{entry.relatedItem.primaryMaterialName}</strong>
        <p>{getRelatedReason(entry)}</p>
      </div>
    </section>
  )
}

export default function MaterialRecommendationDetailDrawer({
  entry,
  index,
  total,
  scopeLabel,
  onCopyEntry,
  onNext,
  onPrevious,
  activeTab,
  onActiveTabChange,
  variant = 'panel',
}: MaterialRecommendationDetailDrawerProps) {
  if (!entry) {
    return (
      <aside
        className={[
          'material-recommendations-evidence',
          variant === 'page' ? 'material-recommendations-evidence--page' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label="当前素材核对详情"
      >
        <div className="material-recommendations-evidence__empty">
          当前筛选下没有可核对素材。
        </div>
      </aside>
    )
  }

  const { item } = entry
  const evidenceTabs = getEvidenceTabs(entry)
  const resolvedActiveTab = getResolvedActiveTab(entry, activeTab)
  const liveTone = getLiveTone(entry)
  const visibleReviewBadges = entry.reviewBadges.slice(0, 2)
  const visibleReasonTags = visibleReviewBadges.length > 0 ? entry.reasonTags.slice(0, 1) : entry.reasonTags.slice(0, 2)

  return (
    <aside
      className={[
        'material-recommendations-evidence',
        variant === 'page' ? 'material-recommendations-evidence--page' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label="当前素材核对详情"
    >
      <header
        className={[
          'material-recommendations-evidence__header',
          'material-recommendations-evidence__header--live',
          `material-recommendations-evidence__header--tone-${liveTone}`,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="material-recommendations-evidence__identity">
          <span
            className={[
              'material-recommendations-live-avatar',
              'material-recommendations-live-avatar--large',
              `material-recommendations-live-avatar--${entry.actionKind}`,
            ]
              .filter(Boolean)
              .join(' ')}
            aria-hidden="true"
          >
            {getMaterialInitial(item.primaryMaterialName)}
          </span>
          <div className="material-recommendations-evidence__headline">
            <div className="material-recommendations-evidence__kicker">
              {index + 1} / {total} · 素材诊断
            </div>
            <h2>{item.primaryMaterialName}</h2>
          </div>
        </div>
        <div className="material-recommendations-evidence__subline">
          <span>{getHeadlineQueueLabel(entry)}</span>
          <span
            className={[
              'material-recommendations-status-chip',
              `material-recommendations-status-chip--${liveTone}`,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <i aria-hidden="true" />
            {item.status || '--'}
          </span>
          <span>{entry.handlingLabel}</span>
          <span>{scopeLabel}</span>
        </div>

        <div className="material-recommendations-evidence__tags" aria-label="诊断标签">
          {visibleReviewBadges.map((badge) => (
            <span
              key={badge}
              className={[
                'material-recommendations-quality-tag',
                'material-recommendations-quality-tag--warning',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {badge}
            </span>
          ))}
          {visibleReasonTags.map((tag) => (
            <span
              key={tag.label}
              className={[
                'material-recommendations-diagnosis-tag',
                tag.tone ? `material-recommendations-diagnosis-tag--${tag.tone}` : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {tag.label}
            </span>
          ))}
        </div>

        <div className="material-recommendations-evidence__quick-metrics" aria-label="当前素材关键指标">
          {entry.quickMetrics.map((metric) => (
            <span
              key={metric.label}
              className={[
                metric.tone === 'strong' ? 'is-strong' : '',
                metric.tone === 'warning' ? 'is-warning' : '',
                metric.tone === 'muted' ? 'is-muted' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <em>{metric.label}</em>
              <strong
                className={[
                  metric.tone === 'strong' ? 'is-strong' : '',
                  metric.tone === 'warning' ? 'is-warning' : '',
                  metric.tone === 'muted' ? 'is-muted' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {metric.value}
              </strong>
              {metric.note ? <small>{metric.note}</small> : null}
            </span>
          ))}
        </div>
      </header>

      <div className="material-recommendations-evidence__body">
        {renderDecisionCard(entry)}
        <div className="material-recommendations-evidence-tabs" role="tablist" aria-label="素材核对内容">
          {evidenceTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={resolvedActiveTab === tab.value}
              className={[
                'material-recommendations-evidence-tab',
                resolvedActiveTab === tab.value ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onActiveTabChange(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {resolvedActiveTab === 'reason' ? renderReasonTab(entry) : null}
        {resolvedActiveTab === 'profile' ? renderProfileTab(entry) : null}
        {resolvedActiveTab === 'chain' ? renderChainTab(entry) : null}
        {resolvedActiveTab === 'duplicate' ? renderDuplicateTab(entry) : null}
      </div>

      <footer className="material-recommendations-evidence__footer">
        <button
          type="button"
          className="material-recommendations-secondary-button"
          onClick={onPrevious}
          disabled={total <= 1}
        >
          上一条
        </button>
        <button
          type="button"
          className="material-recommendations-secondary-button"
          onClick={onNext}
          disabled={total <= 1}
        >
          下一条
        </button>
        <button
          type="button"
          className="material-recommendations-primary-button material-recommendations-evidence__copy"
          onClick={() => onCopyEntry(entry)}
        >
          复制核对摘要
        </button>
      </footer>
    </aside>
  )
}
