import type { AccountOperationsDailyAccountItem } from '../types'
import { formatAccountOperationsNumber } from '../utils/format'

interface AccountOperationsBreakdownTableProps {
  breakdown: AccountOperationsDailyAccountItem[]
}

export default function AccountOperationsBreakdownTable({
  breakdown,
}: AccountOperationsBreakdownTableProps) {
  return (
    <section className="account-operations-panel">
      <div className="account-operations-panel__header">
        <div>
          <h2 className="account-operations-panel__title">账户日汇总</h2>
          <p className="account-operations-panel__desc">
            按日期和账户名汇总当天新增/下线计划，以及关联素材条数。
          </p>
        </div>
      </div>

      {breakdown.length === 0 ? (
        <div className="account-operations-empty">当前区间没有账户日汇总数据。</div>
      ) : (
        <div className="account-operations-table-shell">
          <table className="account-operations-table">
            <thead>
              <tr>
                <th>日期</th>
                <th>账户名</th>
                <th>新增计划</th>
                <th>下线计划</th>
                <th>计划事件数</th>
                <th>素材条数</th>
                <th>新素材条数</th>
                <th>老素材条数</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.map((item) => (
                <tr key={`${item.date}-${item.accountName}`}>
                  <td>{item.date}</td>
                  <td>{item.accountName}</td>
                  <td>{formatAccountOperationsNumber(item.newPlanCount)}</td>
                  <td>{formatAccountOperationsNumber(item.offlinePlanCount)}</td>
                  <td>{formatAccountOperationsNumber(item.planEventCount)}</td>
                  <td>{formatAccountOperationsNumber(item.materialRowCount)}</td>
                  <td>{formatAccountOperationsNumber(item.newMaterialRowCount)}</td>
                  <td>{formatAccountOperationsNumber(item.oldMaterialRowCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
