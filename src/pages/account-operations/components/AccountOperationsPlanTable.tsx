import type { AccountOperationsPlanDetailItem } from '../types'
import { formatAccountOperationsNumber } from '../utils/format'

interface AccountOperationsPlanTableProps {
  plans: AccountOperationsPlanDetailItem[]
}

export default function AccountOperationsPlanTable({
  plans,
}: AccountOperationsPlanTableProps) {
  return (
    <section className="account-operations-panel">
      <div className="account-operations-panel__header">
        <div>
          <h2 className="account-operations-panel__title">计划明细</h2>
          <p className="account-operations-panel__desc">
            展示每个计划事件对应的计划、类型、模块和素材条数。
          </p>
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="account-operations-empty">当前区间没有计划明细数据。</div>
      ) : (
        <div className="account-operations-table-shell">
          <table className="account-operations-table account-operations-table--plans">
            <thead>
              <tr>
                <th>日期</th>
                <th>参考快照日</th>
                <th>账户名</th>
                <th>动作</th>
                <th>计划名称</th>
                <th>计划 ID</th>
                <th>类型</th>
                <th>模块</th>
                <th>素材条数</th>
                <th>新素材条数</th>
                <th>老素材条数</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((item) => (
                <tr
                  key={`${item.date}-${item.accountName}-${item.eventType}-${item.planId}-${item.planName}`}
                >
                  <td>{item.date}</td>
                  <td>{item.referenceStatDay || '--'}</td>
                  <td>{item.accountName}</td>
                  <td>{item.eventLabel}</td>
                  <td>{item.planName || '--'}</td>
                  <td>{item.planId || '--'}</td>
                  <td>{item.typeName || '--'}</td>
                  <td>{item.moduleName || '--'}</td>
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
