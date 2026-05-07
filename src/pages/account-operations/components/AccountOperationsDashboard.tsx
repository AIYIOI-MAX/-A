import type {
  AccountOperationsAccountRow,
  AccountOperationsAgeBucket,
  AccountOperationsPlanOverview,
  AccountOperationsSummary,
  AccountOperationsTrendPoint,
} from '../types'
import {
  formatAccountOperationsAge,
  formatAccountOperationsCurrency,
  formatAccountOperationsDate,
  formatAccountOperationsNumber,
  formatAccountOperationsPercent,
} from '../utils/format'

interface AccountOperationsDashboardProps {
  summary: AccountOperationsSummary
  planSurvivalDistribution: AccountOperationsAgeBucket[]
  trend: AccountOperationsTrendPoint[]
  accounts: AccountOperationsAccountRow[]
  recentNewPlans: AccountOperationsPlanOverview[]
  selectedAccount: string
  startDate: string
  endDate: string
  onOpenAccount: (accountName: string) => void
  onOpenPlan: (planIdentifier: string, accountName: string) => void
}

function findTrendPoint(trend: AccountOperationsTrendPoint[], targetDate: string) {
  return trend.find((item) => item.date === targetDate) ?? null
}

export default function AccountOperationsDashboard({
  summary,
  planSurvivalDistribution,
  trend,
  accounts,
  recentNewPlans,
  selectedAccount,
  startDate,
  endDate,
  onOpenAccount,
  onOpenPlan,
}: AccountOperationsDashboardProps) {
  const recentTrend = trend.slice(-14)
  const startSnapshot = findTrendPoint(trend, startDate) ?? trend[0] ?? null
  const endSnapshot = findTrendPoint([...trend].reverse(), endDate) ?? trend[trend.length - 1] ?? null
  const maxSurvivalBucketCount = Math.max(...planSurvivalDistribution.map((item) => item.count), 1)
  const summaryCards = [
    { label: '活跃计划', value: formatAccountOperationsNumber(summary.activePlanCount) },
    { label: '新增计划', value: formatAccountOperationsNumber(summary.recentNewPlanCount) },
    { label: '下线计划', value: formatAccountOperationsNumber(summary.recentOfflinePlanCount) },
    {
      label: '净变化',
      value: `${summary.planNetChange >= 0 ? '+' : ''}${formatAccountOperationsNumber(summary.planNetChange)}`,
    },
    { label: '在线素材', value: formatAccountOperationsNumber(summary.onlineMaterialCount) },
    {
      label: '留资成本',
      value: formatAccountOperationsCurrency(summary.rangeMetrics.costPerMessageLead, 2),
    },
  ]

  return (
    <div className="account-operations-stack">
      <section className="account-operations-section">
        <div className="account-operations-section__header">
          <div>
            <div className="account-operations-section__eyebrow">Overview</div>
            <h2 className="account-operations-section__title">总览区</h2>
          </div>
          <div className="account-operations-section__meta">
            先看观察窗口变化，再看结束日快照，最后进入账户工作台和计划观察池。
          </div>
        </div>

        <div className="account-operations-window-overview">
          <article className="account-operations-window-overview__card">
            <div className="account-operations-summary-card__label">窗口起点</div>
            <div className="account-operations-window-overview__value">
              {formatAccountOperationsDate(startDate)}
            </div>
            <div className="account-operations-window-overview__meta">
              <span>活跃计划 {formatAccountOperationsNumber(startSnapshot?.activePlanCount ?? 0)}</span>
              <span>消耗 {formatAccountOperationsCurrency(startSnapshot?.metrics.spend ?? 0)}</span>
            </div>
          </article>

          <article className="account-operations-window-overview__card">
            <div className="account-operations-summary-card__label">窗口终点</div>
            <div className="account-operations-window-overview__value">
              {formatAccountOperationsDate(endDate)}
            </div>
            <div className="account-operations-window-overview__meta">
              <span>活跃计划 {formatAccountOperationsNumber(endSnapshot?.activePlanCount ?? 0)}</span>
              <span>留资 {formatAccountOperationsNumber(endSnapshot?.metrics.messageLead ?? 0)}</span>
            </div>
          </article>

          <article className="account-operations-window-overview__card">
            <div className="account-operations-summary-card__label">窗口判断</div>
            <div className="account-operations-window-overview__value">
              {summary.planNetChange >= 0 ? '+' : ''}
              {formatAccountOperationsNumber(summary.planNetChange)}
            </div>
            <div className="account-operations-window-overview__meta">
              <span>新增 {formatAccountOperationsNumber(summary.recentNewPlanCount)}</span>
              <span>下线 {formatAccountOperationsNumber(summary.recentOfflinePlanCount)}</span>
            </div>
          </article>
        </div>

        <div className="account-operations-kpi-strip">
          {summaryCards.map((card) => (
            <article key={card.label} className="account-operations-kpi-card">
              <div className="account-operations-kpi-card__label">{card.label}</div>
              <div className="account-operations-kpi-card__value">{card.value}</div>
            </article>
          ))}
        </div>
      </section>

      <div className="account-operations-dashboard-grid">
        <section className="account-operations-section">
          <div className="account-operations-section__header">
            <div>
              <div className="account-operations-section__eyebrow">Trend</div>
              <h2 className="account-operations-section__title">趋势与窗口变化</h2>
            </div>
            <div className="account-operations-section__meta">
              固定展示最近 14 天，保留新增、下线、活跃、CTR、留资和消耗。
            </div>
          </div>

          <div className="account-operations-inline-metrics">
            <span>窗口账户 {formatAccountOperationsNumber(summary.accountCount)}</span>
            <span>窗口留资 {formatAccountOperationsNumber(summary.rangeMetrics.messageLead)}</span>
            <span>窗口消耗 {formatAccountOperationsCurrency(summary.rangeMetrics.spend)}</span>
            <span>CTR {formatAccountOperationsPercent(summary.rangeMetrics.ctr)}</span>
          </div>

          <div className="account-operations-table-shell">
            <table className="account-operations-table account-operations-table--compact">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>新增</th>
                  <th>下线</th>
                  <th>活跃</th>
                  <th>CTR</th>
                  <th>留资</th>
                  <th>消耗</th>
                </tr>
              </thead>
              <tbody>
                {recentTrend.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="account-operations-empty-state">当前窗口没有趋势数据。</div>
                    </td>
                  </tr>
                ) : (
                  recentTrend.map((item) => (
                    <tr key={item.date}>
                      <td>{formatAccountOperationsDate(item.date)}</td>
                      <td>{formatAccountOperationsNumber(item.newPlanCount)}</td>
                      <td>{formatAccountOperationsNumber(item.offlinePlanCount)}</td>
                      <td>{formatAccountOperationsNumber(item.activePlanCount)}</td>
                      <td>{formatAccountOperationsPercent(item.metrics.ctr)}</td>
                      <td>{formatAccountOperationsNumber(item.metrics.messageLead)}</td>
                      <td>{formatAccountOperationsCurrency(item.metrics.spend)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="account-operations-section">
          <div className="account-operations-section__header">
            <div>
              <div className="account-operations-section__eyebrow">End Snapshot</div>
              <h2 className="account-operations-section__title">结束日快照</h2>
            </div>
            <div className="account-operations-section__meta">
              重点看结束日仍在投放的计划池，判断当前库存是否偏老或偏短。
            </div>
          </div>

          <div className="account-operations-inline-metrics">
            <span>活跃计划 {formatAccountOperationsNumber(summary.activePlanCount)}</span>
            <span>平均存活 {formatAccountOperationsAge(summary.averagePlanActiveDays)}</span>
            <span>中位存活 {formatAccountOperationsAge(summary.medianPlanActiveDays)}</span>
          </div>

          <div className="account-operations-age-list">
            {planSurvivalDistribution.length === 0 ? (
              <div className="account-operations-empty-state">当前窗口没有计划存活分布。</div>
            ) : (
              planSurvivalDistribution.map((item) => (
                <div key={item.bucket} className="account-operations-age-list__item">
                  <div className="account-operations-age-list__label">{item.bucket}</div>
                  <div className="account-operations-age-list__bar">
                    <span
                      style={{ width: `${(item.count / maxSurvivalBucketCount) * 100}%` }}
                    />
                  </div>
                  <div className="account-operations-age-list__value">
                    {formatAccountOperationsNumber(item.count)}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="account-operations-section">
        <div className="account-operations-section__header">
          <div>
            <div className="account-operations-section__eyebrow">Workbench</div>
            <h2 className="account-operations-section__title">账户工作台</h2>
          </div>
          <div className="account-operations-section__meta">
            左侧看账户表，右侧看新建计划观察池。点击任意记录进入右侧详情抽屉。
          </div>
        </div>

        <div className="account-operations-workbench">
          <div className="account-operations-workbench__main">
            <div className="account-operations-table-shell">
              <table className="account-operations-table">
                <thead>
                  <tr>
                    <th>账户</th>
                    <th>活跃计划</th>
                    <th>新增计划</th>
                    <th>下线计划</th>
                    <th>平均存活</th>
                    <th>留资</th>
                    <th>消耗</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {accounts.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        <div className="account-operations-empty-state">当前范围没有账户数据。</div>
                      </td>
                    </tr>
                  ) : (
                    accounts.map((item) => (
                      <tr
                        key={item.accountName}
                        className={
                          item.accountName === selectedAccount
                            ? 'account-operations-table__row--active'
                            : ''
                        }
                      >
                        <td>{item.accountName}</td>
                        <td>{formatAccountOperationsNumber(item.activePlanCount)}</td>
                        <td>{formatAccountOperationsNumber(item.recentNewPlanCount)}</td>
                        <td>{formatAccountOperationsNumber(item.recentOfflinePlanCount)}</td>
                        <td>{formatAccountOperationsAge(item.averagePlanActiveDays)}</td>
                        <td>{formatAccountOperationsNumber(item.metrics.messageLead)}</td>
                        <td>{formatAccountOperationsCurrency(item.metrics.spend)}</td>
                        <td className="is-right">
                          <button
                            type="button"
                            className="account-operations-link-button"
                            onClick={() => onOpenAccount(item.accountName)}
                          >
                            查看详情
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="account-operations-workbench__rail">
            <div className="account-operations-workbench__rail-header">
              <h3 className="account-operations-subsection__title">新建计划观察池</h3>
              <p className="account-operations-plan-pool__desc">
                重点看最近新建计划是否还在线、跑了多久、最近结果有没有变好。
              </p>
            </div>

            <div className="account-operations-plan-list">
              {recentNewPlans.length === 0 ? (
                <div className="account-operations-empty-state">当前窗口没有新建计划。</div>
              ) : (
                recentNewPlans.map((item) => (
                  <article key={item.planIdentifier} className="account-operations-plan-card">
                    <div className="account-operations-plan-card__top">
                      <div>
                        <div className="account-operations-plan-card__account">{item.accountName}</div>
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
                      <span>模块 {item.moduleName || '--'}</span>
                      <span>存活 {formatAccountOperationsAge(item.activeDays)}</span>
                    </div>

                    <div className="account-operations-plan-card__metrics">
                      <span>最近 CTR {formatAccountOperationsPercent(item.recentWindow.ctr)}</span>
                      <span>最近留资 {formatAccountOperationsNumber(item.recentWindow.messageLead)}</span>
                      <span>
                        最近留资成本 {formatAccountOperationsCurrency(item.recentWindow.costPerMessageLead, 2)}
                      </span>
                    </div>

                    <p className="account-operations-plan-card__note">{item.statusNote}</p>

                    <div className="account-operations-plan-card__actions">
                      <button
                        type="button"
                        className="account-operations-link-button"
                        onClick={() => onOpenPlan(item.planIdentifier, item.accountName)}
                      >
                        打开计划
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </aside>
        </div>
      </section>
    </div>
  )
}
