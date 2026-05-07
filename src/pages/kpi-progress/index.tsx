import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import KpiMonthPicker from './components/KpiMonthPicker'
import KpiProgressFilters from './components/KpiProgressFilters'
import KpiProgressModal from './components/KpiProgressModal'
import KpiProgressTable from './components/KpiProgressTable'
import KpiScopeOverview from './components/KpiScopeOverview'
import KpiTargetForm from './components/KpiTargetForm'
import { useKpiProgressPage } from './hooks/useKpiProgressPage'
import { deleteKpiTarget, upsertKpiTarget } from './services/api'
import './styles/kpi-progress.css'
import type {
  KpiMetricView,
  KpiProgressFilters as KpiProgressFilterState,
  KpiProgressPayload,
  KpiTargetBatchRow,
} from './types'
import { dedupeScopedMetricItems } from './utils/dedupe'
import { applyKpiFilterChange } from './utils/filters'
import { formatKpiRate } from './utils/format'
import { buildProgressRate, hasConfiguredTarget } from './utils/progress'
import { matchesKpiScope } from './utils/scope'

const PRIMARY_TYPE_ORDER = ['all', '医生号', '本地推']
const KPI_METRIC_VIEW_SEGMENTS: { value: KpiMetricView; label: string }[] = [
  { value: 'all', label: '全部指标' },
  { value: 'unconfigured', label: '只看未配置' },
  { value: 'risk', label: '只看风险' },
]

function formatMonthChip(targetMonth: string) {
  if (!targetMonth) {
    return '--'
  }

  const [year, month] = targetMonth.split('-')
  return `${year}年${month}月`
}

function formatScopeLabel(selectedType: string, selectedModule: string) {
  if (selectedModule !== 'all') {
    return selectedModule
  }
  if (selectedType !== 'all') {
    return selectedType
  }
  return '当前全组'
}

function buildTypeSectionTitle(payload: KpiProgressPayload) {
  if (payload.selectedType === 'all') {
    return '全部 KPI 完成情况'
  }
  return `${payload.selectedType} KPI 完成情况`
}

function buildModuleDetailTitle(filters: KpiProgressFilterState) {
  return filters.selectedModule !== 'all'
    ? `${filters.selectedModule} KPI 完成情况`
    : `${filters.selectedType} 模块明细`
}

function sortTypePayloads(payloads: KpiProgressPayload[]) {
  return [...payloads].sort((left, right) => {
    const leftIndex = PRIMARY_TYPE_ORDER.indexOf(left.selectedType)
    const rightIndex = PRIMARY_TYPE_ORDER.indexOf(right.selectedType)

    if (leftIndex !== -1 || rightIndex !== -1) {
      const normalizedLeftIndex = leftIndex === -1 ? Number.MAX_SAFE_INTEGER : leftIndex
      const normalizedRightIndex = rightIndex === -1 ? Number.MAX_SAFE_INTEGER : rightIndex
      return normalizedLeftIndex - normalizedRightIndex
    }

    return left.selectedType.localeCompare(right.selectedType, 'zh-CN')
  })
}

function buildDashboardSummary(payload: KpiProgressPayload) {
  const items = dedupeScopedMetricItems(
    payload.items,
    payload.selectedType,
    payload.selectedModule,
  )
  const configuredItems = items.filter(hasConfiguredTarget)
  const progressRates = configuredItems
    .map((item) => buildProgressRate(item, payload))
    .filter((value): value is number => value !== null && value !== undefined)
  const averageCompletionRate = progressRates.length
    ? progressRates.reduce((sum, value) => sum + value, 0) / progressRates.length
    : null
  const riskItems = configuredItems
    .filter((item) => {
      const progressRate = buildProgressRate(item, payload)
      return progressRate === null || progressRate === undefined || progressRate < 0.8
    })
    .sort((left, right) => {
      const leftRate = buildProgressRate(left, payload)
      const rightRate = buildProgressRate(right, payload)
      return (leftRate ?? -1) - (rightRate ?? -1)
    })

  return {
    metricCount: payload.metricOptions.length,
    configuredCount: configuredItems.length,
    pendingCount: Math.max(payload.metricOptions.length - configuredItems.length, 0),
    achievedCount: progressRates.filter((value) => value >= 1).length,
    riskCount: riskItems.length,
    averageCompletionRate,
    firstRiskMetric: riskItems[0]?.metricLabel ?? null,
  }
}

export default function KpiProgressPage() {
  const [searchParams] = useSearchParams()
  const [setupOpen, setSetupOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null)
  const [metricView, setMetricView] = useState<KpiMetricView>('all')

  const {
    filters,
    targetsPayload,
    currentDetailPayload,
    typeOverviewPayloads,
    moduleOverviewPayloads,
    modalScopePayloads,
    modalScopeKind,
    loading,
    saving: requestSaving,
    errorMessage,
    updateFilter,
    reload,
  } = useKpiProgressPage({
    targetMonth: searchParams.get('targetMonth') || undefined,
    selectedType: searchParams.get('selectedType') || undefined,
    selectedModule: searchParams.get('selectedModule') || undefined,
  })

  const currentScope = formatScopeLabel(filters.selectedType, filters.selectedModule)
  const filteredItems = dedupeScopedMetricItems(
    targetsPayload.items.filter((item) =>
      matchesKpiScope(item, filters.selectedType, filters.selectedModule),
    ),
    filters.selectedType,
    filters.selectedModule,
  )
  const configuredCount = filteredItems.length
  const pendingCount = Math.max(targetsPayload.metricOptions.length - configuredCount, 0)
  const scopeSummary = useMemo(
    () => [
      formatMonthChip(filters.targetMonth),
      filters.selectedType === 'all' ? '全部类型' : filters.selectedType,
      filters.selectedModule === 'all' ? '全部模块' : filters.selectedModule,
    ],
    [filters.selectedModule, filters.selectedType, filters.targetMonth],
  )
  const typeSections = useMemo(
    () => sortTypePayloads(typeOverviewPayloads),
    [typeOverviewPayloads],
  )
  const dashboardSummary = useMemo(
    () => buildDashboardSummary(currentDetailPayload),
    [currentDetailPayload],
  )
  const needsInitialSetup = dashboardSummary.configuredCount === 0
  const showModuleBoard = filters.selectedType !== 'all' && moduleOverviewPayloads.length > 0
  const showModuleDetail = filters.selectedType !== 'all' && filters.selectedModule !== 'all'

  function openSetupWindow() {
    setSaveErrorMessage(null)
    setSetupOpen(true)
  }

  function openAllGroupSetup() {
    updateFilter('selectedType', 'all')
    updateFilter('selectedModule', 'all')
    setSaveErrorMessage(null)
    setSetupOpen(true)
  }

  function closeSetupWindow() {
    setSetupOpen(false)
    setSaveErrorMessage(null)
  }

  function handleFilterChange<Key extends keyof KpiProgressFilterState>(
    key: Key,
    value: KpiProgressFilterState[Key],
  ) {
    const nextFilters = applyKpiFilterChange(filters, key, value)

    if (nextFilters.targetMonth !== filters.targetMonth) {
      updateFilter('targetMonth', nextFilters.targetMonth)
    }
    if (nextFilters.selectedType !== filters.selectedType) {
      updateFilter('selectedType', nextFilters.selectedType)
    }
    if (nextFilters.selectedModule !== filters.selectedModule) {
      updateFilter('selectedModule', nextFilters.selectedModule)
    }
  }

  function selectTypeScope(value: string) {
    updateFilter('selectedType', value)
    updateFilter('selectedModule', 'all')
  }

  function selectModuleScope(value: string) {
    updateFilter('selectedModule', value)
  }

  function resetScope() {
    updateFilter('selectedType', 'all')
    updateFilter('selectedModule', 'all')
  }

  async function saveBatch(rows: KpiTargetBatchRow[]) {
    setSaving(true)
    setSaveErrorMessage(null)

    try {
      for (const row of rows) {
        const targetValue = row.targetValue.trim()

        if (targetValue) {
          await upsertKpiTarget(filters.targetMonth, {
            selectedType: filters.selectedType,
            selectedModule: filters.selectedModule,
            metricKey: row.metricKey,
            metricLabel: row.metricLabel,
            targetValue,
            goalDirection: row.goalDirection,
            remark: row.remark.trim(),
          })
        } else if (row.existingId) {
          await deleteKpiTarget(row.existingId)
        }
      }

      reload()
      closeSetupWindow()
    } catch (error) {
      setSaveErrorMessage(
        error instanceof Error ? error.message : 'KPI 指标保存失败。',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="kpi-progress-page">
      <section className="kpi-progress-topbar">
        <div className="kpi-progress-topbar__main">
          <div className="kpi-progress-topbar__eyebrow">KPI Progress</div>
          <div className="kpi-progress-topbar__headline">
            <h1 className="kpi-progress-topbar__title">KPI 完成度</h1>
            <span className="kpi-progress-topbar__scope-chip">
              当前查看 {currentScope}
            </span>
          </div>
          <div className="kpi-progress-topbar__meta">
            {scopeSummary.map((text) => (
              <span key={text} className="kpi-progress-topbar__meta-chip">
                {text}
              </span>
            ))}
          </div>
        </div>

        <div className="kpi-progress-topbar__controls">
          <div className="kpi-progress-topbar__month">
            <KpiMonthPicker
              label="月份"
              value={filters.targetMonth}
              onChange={(value) => handleFilterChange('targetMonth', value)}
            />
          </div>

          {filters.selectedType !== 'all' || filters.selectedModule !== 'all' ? (
            <button
              type="button"
              className="kpi-progress-secondary-button kpi-progress-secondary-button--active"
              onClick={resetScope}
            >
              返回全组
            </button>
          ) : null}

          <button type="button" className="kpi-progress-secondary-button" onClick={reload}>
            刷新
          </button>

          <button
            type="button"
            className="kpi-progress-secondary-button"
            onClick={openSetupWindow}
          >
            设置指标
          </button>
        </div>
      </section>

      {loading ? (
        <section className="kpi-progress-panel">
          <div className="kpi-progress-state">KPI 数据加载中...</div>
        </section>
      ) : errorMessage ? (
        <section className="kpi-progress-panel">
          <div className="kpi-progress-state">{errorMessage}</div>
        </section>
      ) : (
        <section className="kpi-progress-canvas">
          <section className={`kpi-progress-command ${needsInitialSetup ? 'is-empty' : ''}`}>
            <div className="kpi-progress-command__main">
              <span className="kpi-progress-command__eyebrow">本月 KPI 状态</span>
              <h2 className="kpi-progress-command__title">
                {needsInitialSetup
                  ? '本月 KPI 尚未配置'
                  : dashboardSummary.riskCount > 0
                    ? `有 ${dashboardSummary.riskCount} 个指标需要优先关注`
                    : '当前范围暂无明显风险指标'}
              </h2>
              <p className="kpi-progress-command__desc">
                {needsInitialSetup
                  ? '先配置全组或类型目标，再查看完成度、风险指标和模块进度。'
                  : dashboardSummary.firstRiskMetric
                    ? `优先查看 ${dashboardSummary.firstRiskMetric}，再按类型和模块拆解进度。`
                    : '可以继续按类型和模块查看完成情况，或调整指标筛选范围。'}
              </p>
              <div className="kpi-progress-command__stats">
                <span>
                  <em>已配置</em>
                  <strong>
                    {dashboardSummary.configuredCount} / {dashboardSummary.metricCount}
                  </strong>
                </span>
                <span>
                  <em>待补齐</em>
                  <strong>{dashboardSummary.pendingCount}</strong>
                </span>
                <span>
                  <em>已达成</em>
                  <strong>{dashboardSummary.achievedCount}</strong>
                </span>
                <span>
                  <em>平均进度</em>
                  <strong>{formatKpiRate(dashboardSummary.averageCompletionRate)}</strong>
                </span>
              </div>
            </div>

            <div className="kpi-progress-command__side">
              <div className="kpi-progress-segments" aria-label="KPI 指标视图">
                {KPI_METRIC_VIEW_SEGMENTS.map((segment) => (
                  <button
                    key={segment.value}
                    type="button"
                    className={`kpi-progress-segment ${
                      metricView === segment.value ? 'is-active' : ''
                    }`}
                    aria-pressed={metricView === segment.value}
                    onClick={() => setMetricView(segment.value)}
                  >
                    {segment.label}
                  </button>
                ))}
              </div>

              {needsInitialSetup ? (
                <div className="kpi-progress-command__actions">
                  <button
                    type="button"
                    className="kpi-progress-primary-button"
                    onClick={openAllGroupSetup}
                  >
                    配置全组 KPI
                  </button>
                  <button
                    type="button"
                    className="kpi-progress-secondary-button"
                    onClick={openSetupWindow}
                  >
                    按类型配置
                  </button>
                </div>
              ) : null}
            </div>
          </section>

          <div className="kpi-progress-canvas__sections">
            {typeSections.map((payload) => (
              <KpiProgressTable
                key={`${payload.selectedType}:${payload.selectedModule}`}
                payload={payload}
                title={buildTypeSectionTitle(payload)}
                active={filters.selectedType === payload.selectedType}
                onActivate={() => selectTypeScope(payload.selectedType)}
                metricView={metricView}
                embedded
              />
            ))}
          </div>

          {showModuleBoard ? (
            <div className="kpi-progress-canvas__modules">
              <KpiScopeOverview
                title={`${filters.selectedType} 模块`}
                payloads={moduleOverviewPayloads}
                scopeKind="module"
                activeValue={filters.selectedModule}
                onSelect={selectModuleScope}
                layout="list"
              />
            </div>
          ) : null}

          {showModuleDetail ? (
            <div className="kpi-progress-canvas__detail">
              <KpiProgressTable
                payload={currentDetailPayload}
                title={buildModuleDetailTitle(filters)}
                active
                metricView={metricView}
                embedded
              />
            </div>
          ) : null}
        </section>
      )}

      {setupOpen ? (
        <KpiProgressModal onClose={closeSetupWindow}>
          <div className="kpi-progress-modal__layout">
            <aside className="kpi-progress-modal__sidebar">
              <KpiScopeOverview
                title={modalScopeKind === 'module' ? '模块导航' : '类型导航'}
                payloads={modalScopePayloads}
                scopeKind={modalScopeKind}
                activeValue={
                  modalScopeKind === 'module' ? filters.selectedModule : filters.selectedType
                }
                onSelect={
                  modalScopeKind === 'module' ? selectModuleScope : selectTypeScope
                }
                layout="sidebar"
              />
            </aside>

            <div className="kpi-progress-modal__main">
              <div className="kpi-progress-modal__shell">
                <section className="kpi-progress-hero">
                  <div className="kpi-progress-hero__body">
                    <div className="kpi-progress-hero__main">
                      <div className="kpi-progress-hero__eyebrow">KPI Target Setup</div>
                      <h2 className="kpi-progress-hero__title kpi-progress-modal__title">
                        KPI 指标设置
                      </h2>
                    </div>

                    <div className="kpi-progress-hero__aside">
                      <div className="kpi-progress-hero__summary">
                        <span className="kpi-progress-hero__summary-label">当前设置范围</span>
                        <strong className="kpi-progress-hero__summary-value">{currentScope}</strong>
                      </div>

                      <button
                        type="button"
                        className="kpi-progress-secondary-button"
                        onClick={closeSetupWindow}
                      >
                        关闭窗口
                      </button>
                    </div>
                  </div>
                </section>

                <KpiProgressFilters
                  filters={filters}
                  targetsPayload={targetsPayload}
                  onFilterChange={handleFilterChange}
                  onReload={reload}
                />

                <section className="kpi-progress-panel">
                  <div className="kpi-progress-panel__header">
                    <h2 className="kpi-progress-panel__title">指标设置</h2>
                    <div className="kpi-progress-summary">
                      <span>已配置 {configuredCount}</span>
                      <span>待补齐 {pendingCount}</span>
                    </div>
                  </div>

                  <div className="kpi-progress-scope">
                    {scopeSummary.map((text) => (
                      <span key={text} className="kpi-progress-scope__tag">
                        {text}
                      </span>
                    ))}
                  </div>
                </section>

                <KpiTargetForm
                  key={[
                    filters.targetMonth,
                    filters.selectedType,
                    filters.selectedModule,
                    targetsPayload.metricOptions
                      .map((option) => `${option.value}:${option.goalDirection}`)
                      .join('|'),
                    filteredItems
                      .map((item) =>
                        `${item.id}:${item.metricKey}:${item.targetValue}:${item.goalDirection}:${item.remark}`,
                      )
                      .join('|'),
                  ].join('::')}
                  targetMonth={filters.targetMonth}
                  selectedType={filters.selectedType}
                  selectedModule={filters.selectedModule}
                  targetsPayload={targetsPayload}
                  existingItems={filteredItems}
                  saving={saving || requestSaving}
                  errorMessage={saveErrorMessage}
                  onSave={saveBatch}
                />
              </div>
            </div>
          </div>
        </KpiProgressModal>
      ) : null}
    </div>
  )
}
