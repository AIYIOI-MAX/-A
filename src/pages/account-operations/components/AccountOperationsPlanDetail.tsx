import type { AccountOperationsPlanDetail } from '../types'
import {
  formatAccountOperationsAge,
  formatAccountOperationsCurrency,
  formatAccountOperationsDate,
  formatAccountOperationsNumber,
  formatAccountOperationsPercent,
  formatAccountOperationsSignedPercent,
} from '../utils/format'

interface AccountOperationsPlanDetailProps {
  detail: AccountOperationsPlanDetail
  activeMaterialName: string | null
  onOpenMaterial: (materialName: string) => void
}

export default function AccountOperationsPlanDetail({
  detail,
  activeMaterialName,
  onOpenMaterial,
}: AccountOperationsPlanDetailProps) {
  const maxAgeBucketCount = Math.max(
    ...detail.materialComposition.ageDistribution.map((item) => item.count),
    1,
  )
  const trendRows = detail.trend.slice(-14)
  const summaryCards = [
    { label: '运行状态', value: detail.statusLabel },
    { label: '创建日期', value: formatAccountOperationsDate(detail.createdAt) },
    { label: '存活天数', value: formatAccountOperationsNumber(detail.activeDays) },
    {
      label: '在线素材',
      value: formatAccountOperationsNumber(detail.materialComposition.onlineMaterialCount),
    },
    { label: '新素材', value: formatAccountOperationsNumber(detail.materialComposition.newMaterialCount) },
    { label: '老素材', value: formatAccountOperationsNumber(detail.materialComposition.oldMaterialCount) },
    { label: '窗口消耗', value: formatAccountOperationsCurrency(detail.rangeMetrics.spend) },
    { label: '窗口留资', value: formatAccountOperationsNumber(detail.rangeMetrics.messageLead) },
    {
      label: '留资成本',
      value: formatAccountOperationsCurrency(detail.rangeMetrics.costPerMessageLead, 2),
    },
    { label: 'CTR', value: formatAccountOperationsPercent(detail.rangeMetrics.ctr) },
  ]
  const comparisonCards = [
    {
      label: '消耗变化',
      value: formatAccountOperationsSignedPercent(detail.windowComparison.spendChangeRate),
    },
    {
      label: 'CTR 变化',
      value: formatAccountOperationsSignedPercent(detail.windowComparison.ctrChangeRate),
    },
    {
      label: '留资变化',
      value: formatAccountOperationsSignedPercent(detail.windowComparison.messageLeadChangeRate),
    },
    {
      label: '留资成本变化',
      value: formatAccountOperationsSignedPercent(
        detail.windowComparison.costPerMessageLeadChangeRate,
      ),
    },
  ]

  return (
    <section className="account-operations-detail-shell">
      <div className="account-operations-detail-shell__intro">
        <div className="account-operations-section__eyebrow">Plan Detail</div>
        <h3 className="account-operations-section__title">
          {detail.planName || detail.planId || '未命名计划'}
        </h3>
        <p className="account-operations-section__meta">{detail.statusNote}</p>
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
          <div className="account-operations-comparison-grid">
            {comparisonCards.map((card) => (
              <article key={card.label} className="account-operations-comparison-card">
                <div className="account-operations-comparison-card__label">{card.label}</div>
                <div className="account-operations-comparison-card__value">{card.value}</div>
              </article>
            ))}
          </div>
          <div className="account-operations-window-grid">
            <article className="account-operations-window-card">
              <h4>启动窗口</h4>
              <div>CTR {formatAccountOperationsPercent(detail.launchWindow.ctr)}</div>
              <div>留资 {formatAccountOperationsNumber(detail.launchWindow.messageLead)}</div>
              <div>
                留资成本 {formatAccountOperationsCurrency(detail.launchWindow.costPerMessageLead, 2)}
              </div>
            </article>
            <article className="account-operations-window-card">
              <h4>最近窗口</h4>
              <div>CTR {formatAccountOperationsPercent(detail.recentWindow.ctr)}</div>
              <div>留资 {formatAccountOperationsNumber(detail.recentWindow.messageLead)}</div>
              <div>
                留资成本 {formatAccountOperationsCurrency(detail.recentWindow.costPerMessageLead, 2)}
              </div>
            </article>
          </div>
        </section>

        <section className="account-operations-subsection">
          <h3 className="account-operations-subsection__title">素材年龄结构</h3>
          <div className="account-operations-age-list">
            {detail.materialComposition.ageDistribution.length === 0 ? (
              <div className="account-operations-empty-state">当前计划没有素材年龄分布。</div>
            ) : (
              detail.materialComposition.ageDistribution.map((item) => (
                <div key={item.bucket} className="account-operations-age-list__item">
                  <div className="account-operations-age-list__label">{item.bucket}</div>
                  <div className="account-operations-age-list__bar">
                    <span
                      style={{ width: `${(item.count / maxAgeBucketCount) * 100}%` }}
                    />
                  </div>
                  <div className="account-operations-age-list__value">
                    {formatAccountOperationsNumber(item.count)}
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="account-operations-inline-metrics">
            <span>
              平均年龄 {formatAccountOperationsAge(detail.materialComposition.averageMaterialAgeDays)}
            </span>
            <span>
              中位年龄 {formatAccountOperationsAge(detail.materialComposition.medianMaterialAgeDays)}
            </span>
          </div>
        </section>
      </div>

      <section className="account-operations-subsection">
        <h3 className="account-operations-subsection__title">计划趋势</h3>
        <div className="account-operations-table-shell">
          <table className="account-operations-table">
            <thead>
              <tr>
                <th>日期</th>
                <th>在线素材</th>
                <th>新素材</th>
                <th>CTR</th>
                <th>留资</th>
                <th>消耗</th>
              </tr>
            </thead>
            <tbody>
              {trendRows.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="account-operations-empty-state">当前计划没有趋势数据。</div>
                  </td>
                </tr>
              ) : (
                trendRows.map((item) => (
                  <tr key={item.date}>
                    <td>{formatAccountOperationsDate(item.date)}</td>
                    <td>{formatAccountOperationsNumber(item.onlineMaterialCount)}</td>
                    <td>{formatAccountOperationsNumber(item.newMaterialCount)}</td>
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

      <section className="account-operations-subsection">
        <h3 className="account-operations-subsection__title">素材明细</h3>
        <div className="account-operations-table-shell">
          <table className="account-operations-table">
            <thead>
              <tr>
                <th>素材</th>
                <th>计划内首上</th>
                <th>素材年龄</th>
                <th>当前状态</th>
                <th>CTR</th>
                <th>留资</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {detail.materials.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="account-operations-empty-state">当前计划没有素材明细。</div>
                  </td>
                </tr>
              ) : (
                detail.materials.map((item) => (
                  <tr
                    key={item.canonicalMaterialName}
                    className={
                      item.canonicalMaterialName === activeMaterialName
                        ? 'account-operations-table__row--active'
                        : ''
                    }
                  >
                    <td>
                      <div className="account-operations-table__primary">
                        {item.primaryMaterialName || item.canonicalMaterialName}
                      </div>
                      <div className="account-operations-table__secondary">
                        {item.isNewRelativeToPlan ? '计划内新素材' : '计划内老素材'}
                      </div>
                    </td>
                    <td>{formatAccountOperationsDate(item.firstPlanOnlineDate)}</td>
                    <td>{formatAccountOperationsAge(item.ageDays)}</td>
                    <td>{item.isCurrentOnline ? '在线' : '已下线'}</td>
                    <td>{formatAccountOperationsPercent(item.metrics.ctr)}</td>
                    <td>{formatAccountOperationsNumber(item.metrics.messageLead)}</td>
                    <td className="is-right">
                      <button
                        type="button"
                        className="account-operations-link-button"
                        onClick={() => onOpenMaterial(item.canonicalMaterialName)}
                      >
                        查看素材
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="account-operations-subsection">
        <h3 className="account-operations-subsection__title">素材上线前后影响</h3>
        <div className="account-operations-impact-grid">
          {detail.materialLaunchImpacts.length === 0 ? (
            <div className="account-operations-empty-state">当前计划没有素材影响分析。</div>
          ) : (
            detail.materialLaunchImpacts.map((item) => (
              <article key={item.canonicalMaterialName} className="account-operations-impact-card">
                <div className="account-operations-impact-card__top">
                  <div>
                    <div className="account-operations-impact-card__title">
                      {item.primaryMaterialName || item.canonicalMaterialName}
                    </div>
                    <div className="account-operations-impact-card__date">
                      上线日 {formatAccountOperationsDate(item.firstPlanOnlineDate)}
                    </div>
                  </div>
                  <span className={`account-operations-badge is-${item.impactLabel}`}>
                    {item.impactLabel}
                  </span>
                </div>
                <div className="account-operations-impact-card__metrics">
                  <span>CTR {formatAccountOperationsSignedPercent(item.ctrChangeRate)}</span>
                  <span>留资 {formatAccountOperationsSignedPercent(item.messageLeadChangeRate)}</span>
                  <span>
                    留资成本 {formatAccountOperationsSignedPercent(item.costPerMessageLeadChangeRate)}
                  </span>
                </div>
                <p className="account-operations-impact-card__note">{item.impactNote}</p>
              </article>
            ))
          )}
        </div>
      </section>
    </section>
  )
}
