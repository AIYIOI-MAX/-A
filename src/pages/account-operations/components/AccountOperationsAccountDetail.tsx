import type { AccountOperationsAccountDetail, AccountOperationsPlanOverview } from '../types'
import {
  formatAccountOperationsAge,
  formatAccountOperationsCurrency,
  formatAccountOperationsDate,
  formatAccountOperationsNumber,
  formatAccountOperationsPercent,
} from '../utils/format'

interface AccountOperationsAccountDetailProps {
  detail: AccountOperationsAccountDetail
  activePlanIdentifier: string | null
  onOpenPlan: (planIdentifier: string, accountName: string) => void
}

function renderPlanPool(
  title: string,
  description: string,
  plans: AccountOperationsPlanOverview[],
  activePlanIdentifier: string | null,
  accountName: string,
  onOpenPlan: (planIdentifier: string, accountName: string) => void,
) {
  return (
    <section className="account-operations-plan-pool">
      <div className="account-operations-plan-pool__header">
        <div>
          <h3 className="account-operations-subsection__title">{title}</h3>
          <p className="account-operations-plan-pool__desc">{description}</p>
        </div>
        <div className="account-operations-plan-pool__count">
          {formatAccountOperationsNumber(plans.length)}
        </div>
      </div>

      <div className="account-operations-plan-pool__list">
        {plans.length === 0 ? (
          <div className="account-operations-empty-state">当前没有符合条件的计划。</div>
        ) : (
          plans.map((item) => (
            <article
              key={`${title}-${item.planIdentifier}`}
              className={`account-operations-plan-card account-operations-plan-card--dense${
                item.planIdentifier === activePlanIdentifier
                  ? ' account-operations-plan-card--active'
                  : ''
              }`}
            >
              <div className="account-operations-plan-card__top">
                <div>
                  <div className="account-operations-plan-card__account">{item.moduleName || '--'}</div>
                  <h3 className="account-operations-plan-card__title">
                    {item.planName || item.planId || '未命名计划'}
                  </h3>
                </div>
                <span className={`account-operations-badge is-${item.statusLabel}`}>
                  {item.statusLabel}
                </span>
              </div>

              <div className="account-operations-plan-card__meta">
                <span>创建 {formatAccountOperationsDate(item.createdAt)}</span>
                <span>存活 {formatAccountOperationsAge(item.activeDays)}</span>
              </div>

              <div className="account-operations-plan-card__metrics">
                <span>CTR {formatAccountOperationsPercent(item.rangeMetrics.ctr)}</span>
                <span>留资 {formatAccountOperationsNumber(item.rangeMetrics.messageLead)}</span>
                <span>消耗 {formatAccountOperationsCurrency(item.rangeMetrics.spend)}</span>
              </div>

              <div className="account-operations-plan-card__actions">
                <button
                  type="button"
                  className="account-operations-link-button"
                  onClick={() => onOpenPlan(item.planIdentifier, accountName)}
                >
                  查看计划
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  )
}

export default function AccountOperationsAccountDetail({
  detail,
  activePlanIdentifier,
  onOpenPlan,
}: AccountOperationsAccountDetailProps) {
  const onlinePlans = detail.plans.filter((item) => item.isActive)
  const newPlans = detail.plans
    .filter((item) => item.isRecentNewPlan)
    .sort((left, right) => right.activeDays - left.activeDays)
  const offlinePlans = detail.plans.filter((item) => !item.isActive)
  const recentTrend = detail.trend.slice(-14)
  const summaryCards = [
    { label: '活跃计划', value: formatAccountOperationsNumber(detail.summary.activePlanCount) },
    { label: '新增计划', value: formatAccountOperationsNumber(detail.summary.recentNewPlanCount) },
    { label: '下线计划', value: formatAccountOperationsNumber(detail.summary.recentOfflinePlanCount) },
    { label: '平均存活', value: formatAccountOperationsAge(detail.summary.averagePlanActiveDays) },
    { label: '窗口留资', value: formatAccountOperationsNumber(detail.summary.rangeMetrics.messageLead) },
    {
      label: '留资成本',
      value: formatAccountOperationsCurrency(detail.summary.rangeMetrics.costPerMessageLead, 2),
    },
  ]

  return (
    <section className="account-operations-detail-shell">
      <div className="account-operations-detail-shell__intro">
        <div className="account-operations-section__eyebrow">Account Detail</div>
        <h3 className="account-operations-section__title">{detail.accountName}</h3>
        <p className="account-operations-section__meta">
          账户详情按摘要、趋势、关键事件和计划池四层展开，方便继续下钻到计划。
        </p>
      </div>

      <div className="account-operations-summary-grid account-operations-summary-grid--dense">
        {summaryCards.map((card) => (
          <article key={card.label} className="account-operations-summary-card">
            <div className="account-operations-summary-card__label">{card.label}</div>
            <div className="account-operations-summary-card__value">{card.value}</div>
          </article>
        ))}
      </div>

      <section className="account-operations-subsection">
        <h3 className="account-operations-subsection__title">账户趋势</h3>
        <div className="account-operations-table-shell">
          <table className="account-operations-table account-operations-table--compact">
            <thead>
              <tr>
                <th>日期</th>
                <th>新增</th>
                <th>下线</th>
                <th>活跃</th>
                <th>留资</th>
                <th>消耗</th>
              </tr>
            </thead>
            <tbody>
              {recentTrend.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="account-operations-empty-state">当前账户没有趋势数据。</div>
                  </td>
                </tr>
              ) : (
                recentTrend.map((item) => (
                  <tr key={item.date}>
                    <td>{formatAccountOperationsDate(item.date)}</td>
                    <td>{formatAccountOperationsNumber(item.newPlanCount)}</td>
                    <td>{formatAccountOperationsNumber(item.offlinePlanCount)}</td>
                    <td>{formatAccountOperationsNumber(item.activePlanCount)}</td>
                    <td>{formatAccountOperationsNumber(item.metrics.messageLead)}</td>
                    <td>{formatAccountOperationsCurrency(item.metrics.spend)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="account-operations-subsection">
        <h3 className="account-operations-subsection__title">关键事件</h3>
        <div className="account-operations-event-list">
          {detail.recentEvents.length === 0 ? (
            <div className="account-operations-empty-state">当前账户没有关键事件。</div>
          ) : (
            detail.recentEvents.map((item) => (
              <article key={`${item.date}-${item.planId}-${item.eventType}`} className="account-operations-event-card">
                <div className="account-operations-event-card__top">
                  <div>
                    <div className="account-operations-event-card__meta">
                      <span>{formatAccountOperationsDate(item.date)}</span>
                      <span>{item.eventLabel}</span>
                    </div>
                    <h4 className="account-operations-event-card__title">
                      {item.planName || item.planId || '未命名计划'}
                    </h4>
                  </div>
                </div>
                <div className="account-operations-event-card__meta">
                  <span>素材数 {formatAccountOperationsNumber(item.materialRowCount)}</span>
                  <span>新素材 {formatAccountOperationsNumber(item.newMaterialRowCount)}</span>
                  <span>老素材 {formatAccountOperationsNumber(item.oldMaterialRowCount)}</span>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <div className="account-operations-plan-pools">
        {renderPlanPool(
          '在线计划',
          '结束日仍在线的计划池，用来判断当前账户盘子。',
          onlinePlans,
          activePlanIdentifier,
          detail.accountName,
          onOpenPlan,
        )}
        {renderPlanPool(
          '新建计划',
          '观察窗口内首次出现的计划，用来判断新计划起量情况。',
          newPlans,
          activePlanIdentifier,
          detail.accountName,
          onOpenPlan,
        )}
        {renderPlanPool(
          '下线计划',
          '窗口内出现下线事件的计划，用来复盘近期收缩动作。',
          offlinePlans,
          activePlanIdentifier,
          detail.accountName,
          onOpenPlan,
        )}
      </div>
    </section>
  )
}
