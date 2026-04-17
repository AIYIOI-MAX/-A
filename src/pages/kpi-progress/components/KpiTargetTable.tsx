import type { KpiTargetItem } from '../types'
import { formatKpiNumber } from '../utils/format'

interface KpiTargetTableProps {
  items: KpiTargetItem[]
  saving: boolean
  onDelete: (id: number) => void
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
          <h2 className="kpi-progress-panel__title">已配置 KPI</h2>
          <p className="kpi-progress-panel__desc">当前月份下已落库的 KPI 目标配置。</p>
        </div>
      </div>
      <div className="kpi-progress-table-shell">
        <table className="kpi-progress-table">
          <thead>
            <tr>
              <th>类型 / 模块</th>
              <th>指标</th>
              <th>目标值</th>
              <th>方向</th>
              <th>备注</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <div>{item.selectedType}</div>
                  <div className="kpi-progress-sub">{item.selectedModule}</div>
                </td>
                <td>{item.metricLabel}</td>
                <td>{formatKpiNumber(item.targetValue, 2)}</td>
                <td>{item.goalDirection === 'lower_is_better' ? '越低越好' : '越高越好'}</td>
                <td>{item.remark || '--'}</td>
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
