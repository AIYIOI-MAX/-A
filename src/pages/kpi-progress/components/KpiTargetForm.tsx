import type { KpiTargetDraft, KpiTargetsPayload } from '../types'

interface KpiTargetFormProps {
  draft: KpiTargetDraft
  targetsPayload: KpiTargetsPayload
  saving: boolean
  onDraftChange: <Key extends keyof KpiTargetDraft>(key: Key, value: KpiTargetDraft[Key]) => void
  onSave: () => void
}

export default function KpiTargetForm({
  draft,
  targetsPayload,
  saving,
  onDraftChange,
  onSave,
}: KpiTargetFormProps) {
  return (
    <section className="kpi-progress-panel">
      <div className="kpi-progress-panel__header">
        <div>
          <h2 className="kpi-progress-panel__title">KPI 配置区</h2>
          <p className="kpi-progress-panel__desc">按月维护目标值，保存后立即参与完成度计算。</p>
        </div>
      </div>

      <div className="kpi-progress-form">
        <label className="kpi-progress-toolbar__field">
          <span className="kpi-progress-toolbar__label">类型</span>
          <select
            className="kpi-progress-select"
            value={draft.selectedType}
            onChange={(event) => onDraftChange('selectedType', event.target.value)}
          >
            {targetsPayload.filterOptions.typeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="kpi-progress-toolbar__field">
          <span className="kpi-progress-toolbar__label">模块</span>
          <select
            className="kpi-progress-select"
            value={draft.selectedModule}
            onChange={(event) => onDraftChange('selectedModule', event.target.value)}
          >
            {targetsPayload.filterOptions.moduleOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="kpi-progress-toolbar__field">
          <span className="kpi-progress-toolbar__label">指标</span>
          <select
            className="kpi-progress-select"
            value={draft.metricKey}
            onChange={(event) => onDraftChange('metricKey', event.target.value)}
          >
            {targetsPayload.metricOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="kpi-progress-toolbar__field">
          <span className="kpi-progress-toolbar__label">目标值</span>
          <input
            className="kpi-progress-input"
            value={draft.targetValue}
            onChange={(event) => onDraftChange('targetValue', event.target.value)}
            placeholder="输入目标值"
          />
        </label>

        <label className="kpi-progress-toolbar__field">
          <span className="kpi-progress-toolbar__label">方向</span>
          <select
            className="kpi-progress-select"
            value={draft.goalDirection}
            onChange={(event) => onDraftChange('goalDirection', event.target.value)}
          >
            <option value="higher_is_better">越高越好</option>
            <option value="lower_is_better">越低越好</option>
          </select>
        </label>

        <label className="kpi-progress-toolbar__field kpi-progress-toolbar__field--wide">
          <span className="kpi-progress-toolbar__label">备注</span>
          <input
            className="kpi-progress-input"
            value={draft.remark}
            onChange={(event) => onDraftChange('remark', event.target.value)}
            placeholder="备注"
          />
        </label>
      </div>

      <div className="kpi-progress-panel__actions">
        <button
          type="button"
          className="kpi-progress-primary-button"
          onClick={onSave}
          disabled={saving}
        >
          {saving ? '保存中...' : '保存 KPI 目标'}
        </button>
      </div>
    </section>
  )
}
