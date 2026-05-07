import type { KpiTargetItem } from '../types'
import { formatKpiNumber } from '../utils/format'

interface KpiTargetTableProps {
  items: KpiTargetItem[]
  saving: boolean
  onDelete: (id: number) => void
}

function directionLabel(goalDirection: string) {
  return goalDirection === 'lower_is_better' ? '越低越好' : '越高越好'
}

export default function KpiTargetTable({
  items,
  saving,
  onDelete,
}: KpiTargetTableProps) {
  return (
    <section className="kpi-progress-panel">
      <div className="kpi-progress-panel__header">
        <div>
          <h2 className="kpi-progress-panel__title">已保存目标</h2>
          <p className="kpi-progress-panel__desc">
            当前范围内已经生效的 KPI 指标，会直接参与完成度页计算。
          </p>
        </div>
      </div>

      <div className="kpi-progress-table-shell">
        <table className="kpi-progress-table">
          <thead>
            <tr>
              <th>指标</th>
              <th>目标值</th>
              <th>方向</th>
              <th>备注</th>
              <th>更新时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.metricLabel}</td>
                <td>{formatKpiNumber(item.targetValue, 2)}</td>
                <td>{directionLabel(item.goalDirection)}</td>
                <td>{item.remark || '--'}</td>
                <td>{item.updatedAt || item.createdAt || '--'}</td>
                <td>
                  <button
                    type="button"
                    className="kpi-progress-secondary-button"
                    onClick={() => onDelete(item.id)}
                    disabled={saving}
                  >
                    删除
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
