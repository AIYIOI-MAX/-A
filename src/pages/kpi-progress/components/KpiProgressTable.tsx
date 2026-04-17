import type { KpiProgressPayload } from '../types'
import { formatKpiNumber, formatKpiRate } from '../utils/format'

interface KpiProgressTableProps {
  payload: KpiProgressPayload
}

export default function KpiProgressTable({ payload }: KpiProgressTableProps) {
  return (
    <section className="kpi-progress-panel">
      <div className="kpi-progress-panel__header">
        <div>
          <h2 className="kpi-progress-panel__title">KPI 完成度区</h2>
          <p className="kpi-progress-panel__desc">
            实际值按 {payload.actualDateRange.startDate} 至 {payload.actualDateRange.endDate}{' '}
            统计。
          </p>
        </div>
        <div className="kpi-progress-summary">
          <span>目标 {payload.summary.targetCount}</span>
          <span>达成 {payload.summary.achievedCount}</span>
          <span>平均完成率 {formatKpiRate(payload.summary.averageCompletionRate)}</span>
        </div>
      </div>

      <div className="kpi-progress-table-shell">
        <table className="kpi-progress-table">
          <thead>
            <tr>
              <th>类型 / 模块</th>
              <th>指标</th>
              <th>实际值</th>
              <th>目标值</th>
              <th>完成率</th>
              <th>达成状态</th>
            </tr>
          </thead>
          <tbody>
            {payload.items.map((item) => (
              <tr key={`${item.id}-${item.metricKey}`}>
                <td>
                  <div>{item.selectedType}</div>
                  <div className="kpi-progress-sub">{item.selectedModule}</div>
                </td>
                <td>{item.metricLabel}</td>
                <td>{formatKpiNumber(item.actualValue, 2)}</td>
                <td>{formatKpiNumber(item.targetValue, 2)}</td>
                <td>{formatKpiRate(item.completionRate)}</td>
                <td>{item.achievementStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
