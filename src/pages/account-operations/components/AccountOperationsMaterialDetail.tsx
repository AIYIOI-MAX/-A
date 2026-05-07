import type { AccountOperationsMaterialDetail } from '../types'
import {
  formatAccountOperationsAge,
  formatAccountOperationsCurrency,
  formatAccountOperationsDate,
  formatAccountOperationsNumber,
  formatAccountOperationsPercent,
  formatAccountOperationsSignedPercent,
} from '../utils/format'

interface AccountOperationsMaterialDetailProps {
  detail: AccountOperationsMaterialDetail
}

export default function AccountOperationsMaterialDetail({
  detail,
}: AccountOperationsMaterialDetailProps) {
  const trendRows = detail.trend.slice(-14)
  const summaryCards = [
    {
      label: '计划内首上',
      value: formatAccountOperationsDate(detail.firstPlanOnlineDate),
    },
    { label: '全局首上', value: formatAccountOperationsDate(detail.firstOnlineDate) },
    { label: '在线天数', value: formatAccountOperationsNumber(detail.activeDays) },
    { label: '素材年龄', value: formatAccountOperationsAge(detail.ageDays) },
    { label: '窗口消耗', value: formatAccountOperationsCurrency(detail.rangeMetrics.spend) },
    { label: '窗口留资', value: formatAccountOperationsNumber(detail.rangeMetrics.messageLead) },
    { label: 'CTR', value: formatAccountOperationsPercent(detail.rangeMetrics.ctr) },
    {
      label: '留资成本',
      value: formatAccountOperationsCurrency(detail.rangeMetrics.costPerMessageLead, 2),
    },
  ]

  return (
    <section className="account-operations-detail-shell">
      <div className="account-operations-detail-shell__intro">
        <div className="account-operations-section__eyebrow">Material Detail</div>
        <h3 className="account-operations-section__title">
          {detail.primaryMaterialName || detail.canonicalMaterialName}
        </h3>
        <p className="account-operations-section__meta">
          所属计划：{detail.planName || detail.planId || '未命名计划'}
        </p>
      </div>

      <div className="account-operations-summary-grid">
        {summaryCards.map((card) => (
          <article key={card.label} className="account-operations-summary-card">
            <div className="account-operations-summary-card__label">{card.label}</div>
            <div className="account-operations-summary-card__value">{card.value}</div>
          </article>
        ))}
      </div>

      <div className="account-operations-columns">
        <section className="account-operations-subsection">
          <h3 className="account-operations-subsection__title">关键对比</h3>
          <div className="account-operations-window-grid">
            <article className="account-operations-window-card">
              <h4>上线前窗口</h4>
              <div>CTR {formatAccountOperationsPercent(detail.planImpact.preWindow.ctr)}</div>
              <div>留资 {formatAccountOperationsNumber(detail.planImpact.preWindow.messageLead)}</div>
              <div>
                留资成本 {formatAccountOperationsCurrency(detail.planImpact.preWindow.costPerMessageLead, 2)}
              </div>
            </article>
            <article className="account-operations-window-card">
              <h4>上线后窗口</h4>
              <div>CTR {formatAccountOperationsPercent(detail.planImpact.postWindow.ctr)}</div>
              <div>留资 {formatAccountOperationsNumber(detail.planImpact.postWindow.messageLead)}</div>
              <div>
                留资成本 {formatAccountOperationsCurrency(detail.planImpact.postWindow.costPerMessageLead, 2)}
              </div>
            </article>
          </div>
        </section>

        <section className="account-operations-subsection">
          <h3 className="account-operations-subsection__title">变化结果</h3>
          <div className="account-operations-comparison-grid">
            <article className="account-operations-comparison-card">
              <div className="account-operations-comparison-card__label">CTR 变化</div>
              <div className="account-operations-comparison-card__value">
                {formatAccountOperationsSignedPercent(detail.planImpact.ctrChangeRate)}
              </div>
            </article>
            <article className="account-operations-comparison-card">
              <div className="account-operations-comparison-card__label">留资变化</div>
              <div className="account-operations-comparison-card__value">
                {formatAccountOperationsSignedPercent(detail.planImpact.messageLeadChangeRate)}
              </div>
            </article>
            <article className="account-operations-comparison-card">
              <div className="account-operations-comparison-card__label">留资成本变化</div>
              <div className="account-operations-comparison-card__value">
                {formatAccountOperationsSignedPercent(
                  detail.planImpact.costPerMessageLeadChangeRate,
                )}
              </div>
            </article>
          </div>
        </section>
      </div>

      <section className="account-operations-subsection">
        <h3 className="account-operations-subsection__title">素材趋势</h3>
        <div className="account-operations-table-shell">
          <table className="account-operations-table">
            <thead>
              <tr>
                <th>日期</th>
                <th>CTR</th>
                <th>留资</th>
                <th>有效线索</th>
                <th>消耗</th>
              </tr>
            </thead>
            <tbody>
              {trendRows.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="account-operations-empty-state">当前素材没有趋势数据。</div>
                  </td>
                </tr>
              ) : (
                trendRows.map((item) => (
                  <tr key={item.date}>
                    <td>{formatAccountOperationsDate(item.date)}</td>
                    <td>{formatAccountOperationsPercent(item.metrics.ctr)}</td>
                    <td>{formatAccountOperationsNumber(item.metrics.messageLead)}</td>
                    <td>{formatAccountOperationsNumber(item.metrics.validLead)}</td>
                    <td>{formatAccountOperationsCurrency(item.metrics.spend)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  )
}
