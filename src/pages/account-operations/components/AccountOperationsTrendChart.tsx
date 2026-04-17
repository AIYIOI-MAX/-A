import type { AccountOperationsTrendPoint } from '../types'

interface AccountOperationsTrendChartProps {
  trend: AccountOperationsTrendPoint[]
}

function buildPolylinePoints(values: number[], width: number, height: number, padding: number) {
  const max = Math.max(...values, 1)
  return values
    .map((value, index) => {
      const x = padding + (index * (width - padding * 2)) / Math.max(values.length - 1, 1)
      const y = height - padding - (value / max) * (height - padding * 2)
      return `${x},${y}`
    })
    .join(' ')
}

export default function AccountOperationsTrendChart({
  trend,
}: AccountOperationsTrendChartProps) {
  const width = 920
  const height = 280
  const padding = 26
  const newPlanValues = trend.map((item) => item.newPlanCount)
  const offlinePlanValues = trend.map((item) => item.offlinePlanCount)
  const newMaterialValues = trend.map((item) => item.newMaterialRowCount)
  const oldMaterialValues = trend.map((item) => item.oldMaterialRowCount)

  return (
    <section className="account-operations-panel">
      <div className="account-operations-panel__header">
        <div>
          <h2 className="account-operations-panel__title">每日趋势</h2>
          <p className="account-operations-panel__desc">
            按天展示新增计划、下线计划，以及新老素材条数。
          </p>
        </div>
      </div>

      {trend.length === 0 ? (
        <div className="account-operations-empty">当前区间没有趋势数据。</div>
      ) : (
        <div className="account-operations-chart">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="账户操作趋势图">
            <polyline
              fill="none"
              stroke="#e60023"
              strokeWidth="3"
              points={buildPolylinePoints(newPlanValues, width, height, padding)}
            />
            <polyline
              fill="none"
              stroke="#211922"
              strokeWidth="3"
              points={buildPolylinePoints(offlinePlanValues, width, height, padding)}
            />
            <polyline
              fill="none"
              stroke="#103c25"
              strokeWidth="3"
              points={buildPolylinePoints(newMaterialValues, width, height, padding)}
            />
            <polyline
              fill="none"
              stroke="#91918c"
              strokeWidth="3"
              points={buildPolylinePoints(oldMaterialValues, width, height, padding)}
            />
          </svg>
          <div className="account-operations-chart__legend">
            <span>
              <i className="is-red" /> 新增计划
            </span>
            <span>
              <i className="is-dark" /> 下线计划
            </span>
            <span>
              <i className="is-green" /> 新素材条数
            </span>
            <span>
              <i className="is-gray" /> 老素材条数
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
