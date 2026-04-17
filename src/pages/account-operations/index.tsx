import AccountOperationsBreakdownTable from './components/AccountOperationsBreakdownTable'
import AccountOperationsFilters from './components/AccountOperationsFilters'
import AccountOperationsPlanTable from './components/AccountOperationsPlanTable'
import AccountOperationsSummary from './components/AccountOperationsSummary'
import AccountOperationsTrendChart from './components/AccountOperationsTrendChart'
import { useAccountOperationsPage } from './hooks/useAccountOperationsPage'
import './styles/account-operations.css'

function AccountOperationsPage() {
  const {
    filters,
    payload,
    loading,
    errorMessage,
    updateFilter,
    updateDateRange,
    reload,
  } = useAccountOperationsPage()

  return (
    <div className="account-operations-page">
      <section className="account-operations-hero">
        <div className="account-operations-hero__eyebrow">Operation Monitor</div>
        <h1 className="account-operations-hero__title">账户操作监控</h1>
        <p className="account-operations-hero__desc">
          按账户名查看每天新增和下线的计划，并直接看到每个计划关联的新老素材条数。
          页面只关注计划和素材，不再从项目层级展开。
        </p>
      </section>

      <AccountOperationsFilters
        filters={filters}
        payload={payload}
        onDateRangeChange={updateDateRange}
        onFilterChange={updateFilter}
        onReload={reload}
      />

      {loading ? (
        <section className="account-operations-panel">
          <div className="account-operations-state">账户操作监控加载中...</div>
        </section>
      ) : errorMessage ? (
        <section className="account-operations-panel">
          <div className="account-operations-state">{errorMessage}</div>
        </section>
      ) : (
        <>
          <AccountOperationsSummary summary={payload.summary} />
          <AccountOperationsTrendChart trend={payload.trend} />
          <section className="account-operations-methodology">
            <h2 className="account-operations-methodology__title">{payload.methodology.title}</h2>
            <p className="account-operations-methodology__desc">
              {payload.methodology.description}
            </p>
          </section>
          <AccountOperationsBreakdownTable breakdown={payload.dailyAccounts} />
          <AccountOperationsPlanTable plans={payload.planDetails} />
        </>
      )}
    </div>
  )
}

export default AccountOperationsPage
