import { useMemo, useState } from 'react'
import type {
  KpiTargetBatchRow,
  KpiTargetItem,
  KpiTargetsPayload,
} from '../types'

interface KpiTargetFormProps {
  targetMonth: string
  selectedType: string
  selectedModule: string
  targetsPayload: KpiTargetsPayload
  existingItems: KpiTargetItem[]
  saving: boolean
  errorMessage?: string | null
  onSave: (rows: KpiTargetBatchRow[]) => void
}

function buildDraftRows(
  metricOptions: KpiTargetsPayload['metricOptions'],
  existingByMetricKey: Map<string, KpiTargetItem>,
) {
  return metricOptions.map((option) => {
    const existing = existingByMetricKey.get(option.value)
    return {
      existingId: existing?.id ?? null,
      metricKey: option.value,
      metricLabel: option.label,
      goalDirection: existing?.goalDirection || option.goalDirection,
      targetValue:
        existing?.targetValue === null || existing?.targetValue === undefined
          ? ''
          : String(existing.targetValue),
      remark: existing?.remark || '',
    }
  })
}

function buildScopeLabel(selectedType: string, selectedModule: string) {
  const typeLabel = selectedType === 'all' ? '全部类型' : selectedType
  const moduleLabel = selectedModule === 'all' ? '全部模块' : selectedModule
  return {
    typeLabel,
    moduleLabel,
  }
}

export default function KpiTargetForm({
  targetMonth,
  selectedType,
  selectedModule,
  targetsPayload,
  existingItems,
  saving,
  errorMessage,
  onSave,
}: KpiTargetFormProps) {
  const existingByMetricKey = useMemo(
    () => new Map(existingItems.map((item) => [item.metricKey, item])),
    [existingItems],
  )
  const [rows, setRows] = useState<KpiTargetBatchRow[]>(() =>
    buildDraftRows(targetsPayload.metricOptions, existingByMetricKey),
  )

  const configuredCount = rows.filter((row) => row.targetValue.trim()).length
  const { typeLabel, moduleLabel } = buildScopeLabel(selectedType, selectedModule)

  function updateMetric(metricKey: string, targetValue: string) {
    setRows((current) =>
      current.map((row) =>
        row.metricKey === metricKey
          ? {
              ...row,
              targetValue,
            }
          : row,
      ),
    )
  }

  return (
    <section className="kpi-progress-panel">
      <div className="kpi-progress-panel__header">
        <div>
          <h2 className="kpi-progress-panel__title">KPI 配置区</h2>
          <p className="kpi-progress-panel__desc">
            当前范围下按一行直接填写整组目标值，表头从消费到投产比依次录入。
          </p>
        </div>
        <div className="kpi-progress-summary">
          <span>{targetMonth}</span>
          <span>{moduleLabel}</span>
          <span>
            已配置 {configuredCount} / {targetsPayload.metricOptions.length}
          </span>
        </div>
      </div>

      <div className="kpi-progress-table-shell">
        <table className="kpi-progress-table kpi-progress-table--target-row">
          <thead>
            <tr>
              <th>类型</th>
              {targetsPayload.metricOptions.map((option) => (
                <th key={option.value}>{option.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="kpi-progress-target-scope-cell">
                <div className="kpi-progress-target-scope-primary">{typeLabel}</div>
                {selectedModule !== 'all' ? (
                  <div className="kpi-progress-target-scope-secondary">{moduleLabel}</div>
                ) : null}
              </td>

              {rows.map((row) => (
                <td key={row.metricKey} className="kpi-progress-target-metric-cell">
                  <input
                    className="kpi-progress-input"
                    value={row.targetValue}
                    onChange={(event) => updateMetric(row.metricKey, event.target.value)}
                    placeholder="目标值"
                    inputMode="decimal"
                  />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {errorMessage ? <div className="kpi-progress-form-error">{errorMessage}</div> : null}

      <div className="kpi-progress-panel__actions">
        <button
          type="button"
          className="kpi-progress-primary-button"
          onClick={() => onSave(rows)}
          disabled={saving}
        >
          {saving ? '保存中...' : '保存并查看完成度'}
        </button>
      </div>
    </section>
  )
}
