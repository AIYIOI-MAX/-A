import { useMemo, useState } from 'react'
import AccountOperationsAccountDetail from './components/AccountOperationsAccountDetail'
import AccountOperationsDashboard from './components/AccountOperationsDashboard'
import AccountOperationsDetailDrawer from './components/AccountOperationsDetailDrawer'
import AccountOperationsFilters from './components/AccountOperationsFilters'
import AccountOperationsMaterialDetail from './components/AccountOperationsMaterialDetail'
import AccountOperationsPlanDetail from './components/AccountOperationsPlanDetail'
import { useAccountOperationsPage } from './hooks/useAccountOperationsPage'
import './styles/account-operations.css'
import {
  formatAccountOperationsDateRange,
  formatAccountOperationsNumber,
} from './utils/format'

function resolveOptionLabel(value: string, options: Array<{ value: string; label: string }>) {
  return options.find((item) => item.value === value)?.label ?? value
}

function AccountOperationsPage() {
  const [methodologyOpen, setMethodologyOpen] = useState(false)
  const {
    filters,
    focus,
    overviewPayload,
    focusPayload,
    overviewLoading,
    detailLoading,
    overviewErrorMessage,
    detailErrorMessage,
    updateDateRange,
    applyQuickRange,
    updateFilter,
    resetFilters,
    openAccount,
    openPlan,
    openMaterial,
    closeDrawer,
    goBack,
    reload,
  } = useAccountOperationsPage()

  const scopeChips = useMemo(
    () => [
      formatAccountOperationsDateRange(filters.startDate, filters.endDate),
      resolveOptionLabel(filters.selectedType, overviewPayload.filterOptions.typeOptions),
      resolveOptionLabel(filters.selectedModule, overviewPayload.filterOptions.moduleOptions),
      resolveOptionLabel(filters.selectedAccount, overviewPayload.filterOptions.accountOptions),
    ],
    [
      filters.endDate,
      filters.selectedAccount,
      filters.selectedModule,
      filters.selectedType,
      filters.startDate,
      overviewPayload.filterOptions.accountOptions,
      overviewPayload.filterOptions.moduleOptions,
      overviewPayload.filterOptions.typeOptions,
    ],
  )

  const hasOverviewPayload = Boolean(
    overviewPayload.meta.startDate
    || overviewPayload.dashboard.accounts.length
    || overviewPayload.dashboard.recentNewPlans.length
    || overviewPayload.dashboard.trend.length,
  )

  const activeDrawerTitle = focus.level === 'material'
    ? focusPayload.material?.primaryMaterialName || focus.materialName || '素材详情'
    : focus.level === 'plan'
      ? focusPayload.plan?.planName || focus.planIdentifier || '计划详情'
      : focus.level === 'account'
        ? focusPayload.account?.accountName || focus.accountName || '账户详情'
        : ''

  const breadcrumbItems = useMemo(() => {
    if (focus.level === 'material') {
      return [
        focusPayload.material?.accountName || focus.accountName || '账户',
        focusPayload.material?.planName || focus.planIdentifier || '计划',
        focusPayload.material?.primaryMaterialName || focus.materialName || '素材',
      ]
    }

    if (focus.level === 'plan') {
      return [
        focusPayload.plan?.accountName || focus.accountName || '账户',
        focusPayload.plan?.planName || focus.planIdentifier || '计划',
      ]
    }

    if (focus.level === 'account') {
      return [focusPayload.account?.accountName || focus.accountName || '账户']
    }

    return []
  }, [
    focus.accountName,
    focus.level,
    focus.materialName,
    focus.planIdentifier,
    focusPayload.account,
    focusPayload.material,
    focusPayload.plan,
  ])

  return (
    <div className="account-operations-page">
      <section className="account-operations-hero">
        <div className="account-operations-hero__body">
          <div className="account-operations-hero__main">
            <div className="account-operations-hero__eyebrow">Account Operations</div>
            <h1 className="account-operations-hero__title">账户操作工作台</h1>
            <p className="account-operations-hero__desc">
              上半屏负责管理视角总览，下半屏负责运营视角诊断。详情统一从右侧抽屉进入，
              不再通过多层弹窗叠加。
            </p>
            <div className="account-operations-hero__meta-list">
              {scopeChips.map((item) => (
                <span key={item} className="account-operations-hero__meta-chip">
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="account-operations-hero__aside">
            <div className="account-operations-hero__summary">
              <span className="account-operations-hero__summary-label">当前账户数</span>
              <strong className="account-operations-hero__summary-value">
                {formatAccountOperationsNumber(overviewPayload.dashboard.summary.accountCount)}
              </strong>
            </div>

            <button
              type="button"
              className="account-operations-secondary-button"
              onClick={() => setMethodologyOpen(true)}
            >
              查看口径
            </button>
          </div>
        </div>
      </section>

      <AccountOperationsFilters
        filters={filters}
        typeOptions={overviewPayload.filterOptions.typeOptions}
        moduleOptions={overviewPayload.filterOptions.moduleOptions}
        accountOptions={overviewPayload.filterOptions.accountOptions}
        onDateRangeChange={updateDateRange}
        onQuickRangeChange={applyQuickRange}
        onFilterChange={updateFilter}
        onReset={resetFilters}
        onReload={reload}
      />

      {overviewErrorMessage && hasOverviewPayload ? (
        <section className="account-operations-note">
          <strong>刷新失败：</strong> {overviewErrorMessage}
        </section>
      ) : null}

      {overviewPayload.meta.frequencyUnavailableReason ? (
        <section className="account-operations-note">
          <strong>当前限制：</strong> {overviewPayload.meta.frequencyUnavailableReason}
        </section>
      ) : null}

      {!hasOverviewPayload && overviewLoading ? (
        <section className="account-operations-panel">
          <div className="account-operations-state">账户操作页加载中...</div>
        </section>
      ) : !hasOverviewPayload && overviewErrorMessage ? (
        <section className="account-operations-panel">
          <div className="account-operations-state">{overviewErrorMessage}</div>
        </section>
      ) : (
        <>
          {overviewLoading ? (
            <section className="account-operations-panel">
              <div className="account-operations-state">正在刷新总览数据...</div>
            </section>
          ) : null}

          <AccountOperationsDashboard
            summary={overviewPayload.dashboard.summary}
            planSurvivalDistribution={overviewPayload.dashboard.planSurvivalDistribution}
            trend={overviewPayload.dashboard.trend}
            accounts={overviewPayload.dashboard.accounts}
            recentNewPlans={overviewPayload.dashboard.recentNewPlans}
            selectedAccount={filters.selectedAccount}
            startDate={overviewPayload.meta.startDate || filters.startDate}
            endDate={overviewPayload.meta.endDate || filters.endDate}
            onOpenAccount={openAccount}
            onOpenPlan={openPlan}
          />
        </>
      )}

      {focus.level ? (
        <AccountOperationsDetailDrawer
          title={activeDrawerTitle}
          breadcrumbItems={breadcrumbItems}
          onBack={focus.level === 'account' ? undefined : goBack}
          onClose={closeDrawer}
        >
          {detailLoading ? (
            <section className="account-operations-section">
              <div className="account-operations-state">详情加载中...</div>
            </section>
          ) : detailErrorMessage ? (
            <section className="account-operations-section">
              <div className="account-operations-state">{detailErrorMessage}</div>
            </section>
          ) : focus.level === 'material' && focusPayload.material ? (
            <AccountOperationsMaterialDetail detail={focusPayload.material} />
          ) : focus.level === 'plan' && focusPayload.plan ? (
            <AccountOperationsPlanDetail
              detail={focusPayload.plan}
              activeMaterialName={focus.materialName}
              onOpenMaterial={openMaterial}
            />
          ) : focus.level === 'account' && focusPayload.account ? (
            <AccountOperationsAccountDetail
              detail={focusPayload.account}
              activePlanIdentifier={focus.planIdentifier}
              onOpenPlan={openPlan}
            />
          ) : (
            <section className="account-operations-section">
              <div className="account-operations-empty-state">当前层级没有可展示的详情。</div>
            </section>
          )}
        </AccountOperationsDetailDrawer>
      ) : null}

      {methodologyOpen ? (
        <AccountOperationsDetailDrawer
          title={overviewPayload.methodology.title}
          onClose={() => setMethodologyOpen(false)}
        >
          <section className="account-operations-section">
            <div className="account-operations-section__header">
              <div>
                <div className="account-operations-section__eyebrow">Methodology</div>
                <h3 className="account-operations-section__title">{overviewPayload.methodology.title}</h3>
              </div>
            </div>

            <div className="account-operations-methodology__body">
              {overviewPayload.methodology.notes.length === 0 ? (
                <div className="account-operations-empty-state">当前没有口径说明。</div>
              ) : (
                overviewPayload.methodology.notes.map((item) => (
                  <p key={item} className="account-operations-methodology__desc">
                    {item}
                  </p>
                ))
              )}
            </div>
          </section>
        </AccountOperationsDetailDrawer>
      ) : null}
    </div>
  )
}

export default AccountOperationsPage
