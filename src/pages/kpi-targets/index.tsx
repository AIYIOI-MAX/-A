import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import KpiProgressFilters from '../kpi-progress/components/KpiProgressFilters'
import KpiTargetForm from '../kpi-progress/components/KpiTargetForm'
import KpiTargetTable from '../kpi-progress/components/KpiTargetTable'
import { useKpiProgressPage } from '../kpi-progress/hooks/useKpiProgressPage'
import { deleteKpiTarget, upsertKpiTarget } from '../kpi-progress/services/api'
import { dedupeScopedMetricItems } from '../kpi-progress/utils/dedupe'
import { matchesKpiScope } from '../kpi-progress/utils/scope'
import './styles/kpi-targets.css'
import type { KpiTargetBatchRow } from '../kpi-progress/types'

function KpiTargetsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null)

  const {
    filters,
    targetsPayload,
    loading,
    saving: requestSaving,
    errorMessage,
    updateFilter,
    removeTarget,
    reload,
  } = useKpiProgressPage({
    targetMonth: searchParams.get('targetMonth') || undefined,
    selectedType: searchParams.get('selectedType') || undefined,
    selectedModule: searchParams.get('selectedModule') || undefined,
  })

  const filteredItems = dedupeScopedMetricItems(
    targetsPayload.items.filter((item) => {
      return matchesKpiScope(item, filters.selectedType, filters.selectedModule)
    }),
    filters.selectedType,
    filters.selectedModule,
  )

  const configuredCount = filteredItems.length
  const pendingCount = Math.max(targetsPayload.metricOptions.length - configuredCount, 0)

  const scopeSummary = useMemo(() => {
    const monthLabel = filters.targetMonth
      ? `${filters.targetMonth.replace('-', '年')}月`
      : '--'

    return [
      monthLabel,
      filters.selectedType === 'all' ? '全部类型' : filters.selectedType,
      filters.selectedModule === 'all' ? '全部模块' : filters.selectedModule,
    ]
  }, [filters.selectedModule, filters.selectedType, filters.targetMonth])

  function syncSearchParams() {
    const next = new URLSearchParams(searchParams)
    next.set('targetMonth', filters.targetMonth)
    next.set('selectedType', filters.selectedType)
    next.set('selectedModule', filters.selectedModule)
    setSearchParams(next, { replace: true })
  }

  function buildProgressUrl() {
    const next = new URLSearchParams()
    next.set('targetMonth', filters.targetMonth)
    next.set('selectedType', filters.selectedType)
    next.set('selectedModule', filters.selectedModule)
    return `/kpi-progress?${next.toString()}`
  }

  function notifyOpenerSaved() {
    if (!window.opener || window.opener.closed) {
      return
    }

    window.opener.postMessage(
      {
        type: 'kpi-targets:saved',
        targetMonth: filters.targetMonth,
        selectedType: filters.selectedType,
        selectedModule: filters.selectedModule,
      },
      window.location.origin,
    )
  }

  async function handleRemoveTarget(id: number) {
    await removeTarget(id)
    notifyOpenerSaved()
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
      syncSearchParams()
      notifyOpenerSaved()
      navigate(buildProgressUrl(), { replace: true })
    } catch (error) {
      setSaveErrorMessage(
        error instanceof Error ? error.message : 'KPI 指标保存失败。',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="kpi-targets-page kpi-progress-page">
      <section className="kpi-progress-hero">
        <div className="kpi-progress-hero__eyebrow">KPI Target Setup</div>
        <div className="kpi-progress-hero__body">
          <div>
            <h1 className="kpi-progress-hero__title">KPI 指标设置</h1>
            <p className="kpi-progress-hero__desc">
              这个窗口专门维护当前范围的 KPI 指标，保存后会切回完成度视图。
            </p>
          </div>

          <div className="kpi-progress-hero__aside">
            <div className="kpi-progress-hero__summary">
              <span className="kpi-progress-hero__summary-label">当前设置范围</span>
              <strong className="kpi-progress-hero__summary-value">
                {filters.selectedModule === 'all'
                  ? filters.selectedType === 'all'
                    ? '当前全组'
                    : filters.selectedType
                  : filters.selectedModule}
              </strong>
            </div>

            <button
              type="button"
              className="kpi-progress-secondary-button"
              onClick={() => navigate(buildProgressUrl(), { replace: true })}
            >
              查看完成度
            </button>
          </div>
        </div>
      </section>

      <KpiProgressFilters
        filters={filters}
        targetsPayload={targetsPayload}
        onFilterChange={updateFilter}
        onReload={reload}
      />

      {loading ? (
        <section className="kpi-progress-panel">
          <div className="kpi-progress-state">KPI 数据加载中...</div>
        </section>
      ) : errorMessage ? (
        <section className="kpi-progress-panel">
          <div className="kpi-progress-state">{errorMessage}</div>
        </section>
      ) : (
        <>
          <section className="kpi-progress-panel">
            <div className="kpi-progress-panel__header">
              <div>
                <h2 className="kpi-progress-panel__title">指标设置</h2>
                <p className="kpi-progress-panel__desc">
                  当前筛选范围下维护本月 KPI 目标，保存后会切回完成度视图。
                </p>
              </div>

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
                .map((item) => `${item.id}:${item.metricKey}:${item.targetValue}:${item.goalDirection}:${item.remark}`)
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

          {filteredItems.length === 0 ? (
            <section className="kpi-progress-panel">
              <div className="kpi-progress-state">
                当前范围还没有任何 KPI 目标，可以直接在上面的表单里批量录入。
              </div>
            </section>
          ) : (
            <KpiTargetTable
              items={filteredItems}
              saving={saving || requestSaving}
              onDelete={handleRemoveTarget}
            />
          )}
        </>
      )}
    </div>
  )
}

export default KpiTargetsPage
