import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  OverviewMetricAvailability,
  OverviewMetricKey,
  OverviewMetricScheme,
  OverviewMetricSchemeSource,
} from '../types'
import {
  OVERVIEW_METRIC_GROUP_ORDER,
  OVERVIEW_METRIC_OPTIONS,
} from '../utils/metricCatalog'

const SCHEME_NAME_LIMIT = 20

type OverviewMetricSelectorProps<Key extends string = OverviewMetricKey> = {
  defaultScheme: MetricSelectorScheme<Key>
  customSchemes: MetricSelectorScheme<Key>[]
  activeSchemeId: string
  activeSchemeName: string
  activeSchemeSource: OverviewMetricSchemeSource
  selectedMetricKeys: Key[]
  onApplyScheme: (schemeId: string) => void
  onApplyTemporaryScheme: (metricKeys: Key[]) => void
  onCreateScheme: (name: string, metricKeys: Key[]) => string | null
  onOverwriteScheme: (
    schemeId: string,
    name: string,
    metricKeys: Key[],
  ) => string | null
  onDeleteScheme: (schemeId: string) => string | null
  metricOptions?: MetricSelectorOption<Key>[]
  metricGroupOrder?: readonly string[]
  entryLabel?: string
  allowSavedSchemes?: boolean
  modalTitle?: string
  modalHint?: string
  temporaryHint?: string
  maxSelection?: number
  compact?: boolean
  panelScope?: 'global' | 'workbench'
}

type PanelMode = 'create' | 'edit'

type MetricSelectorOption<Key extends string = string> = {
  key: Key
  label: string
  group: string
  availability: OverviewMetricAvailability
  availabilityNote?: string
}

type MetricSelectorScheme<Key extends string = string> = Omit<OverviewMetricScheme, 'selectedMetrics'> & {
  selectedMetrics: Key[]
}

function moveMetric<Key extends string>(
  metricKeys: Key[],
  targetKey: Key,
  direction: 'up' | 'down',
) {
  const index = metricKeys.indexOf(targetKey)
  const nextIndex = direction === 'up' ? index - 1 : index + 1
  if (index < 0 || nextIndex < 0 || nextIndex >= metricKeys.length) {
    return metricKeys
  }

  const next = [...metricKeys]
  const [item] = next.splice(index, 1)
  next.splice(nextIndex, 0, item)
  return next
}

function OverviewMetricSelector<Key extends string = OverviewMetricKey>({
  defaultScheme,
  customSchemes,
  activeSchemeId,
  activeSchemeName,
  activeSchemeSource,
  selectedMetricKeys,
  onApplyScheme,
  onApplyTemporaryScheme,
  onCreateScheme,
  onOverwriteScheme,
  onDeleteScheme,
  metricOptions = OVERVIEW_METRIC_OPTIONS as unknown as MetricSelectorOption<Key>[],
  metricGroupOrder = OVERVIEW_METRIC_GROUP_ORDER,
  entryLabel = '指标筛选',
  allowSavedSchemes = true,
  modalTitle = '自定义指标',
  modalHint = '全部分组和全部指标直接可见，向下滚动即可勾选；关闭保存开关时，本次仅临时应用。',
  temporaryHint = '关闭保存后，本次配置仅临时使用，不会进入模板列表。',
  maxSelection,
  compact = false,
  panelScope = 'global',
}: OverviewMetricSelectorProps<Key>) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const libraryScrollRef = useRef<HTMLDivElement | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [menuMessage, setMenuMessage] = useState<string | null>(null)
  const [panelMessage, setPanelMessage] = useState<string | null>(null)
  const [draftMetricKeys, setDraftMetricKeys] = useState<Key[]>(selectedMetricKeys)
  const [saveAsCommon, setSaveAsCommon] = useState(false)
  const [draftSchemeName, setDraftSchemeName] = useState('')
  const [panelMode, setPanelMode] = useState<PanelMode>('create')
  const [editingSchemeId, setEditingSchemeId] = useState<string | null>(null)

  const groupedMetrics = useMemo(
    () => {
      const orderedGroups = [
        ...metricGroupOrder,
        ...metricOptions
          .map((item) => item.group)
          .filter((group) => !metricGroupOrder.includes(group)),
      ]

      return orderedGroups.map((group) => ({
        group,
        metrics: metricOptions.filter((item) => item.group === group),
      })).filter((group) => group.metrics.length > 0)
    },
    [metricGroupOrder, metricOptions],
  )
  const metricOptionMap = useMemo(
    () => new Map(metricOptions.map((item) => [item.key, item])),
    [metricOptions],
  )
  const selectedSet = useMemo(() => new Set(draftMetricKeys), [draftMetricKeys])

  useEffect(() => {
    if (!menuOpen) {
      return undefined
    }

    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
        setMenuMessage(null)
      }
    }

    window.addEventListener('mousedown', handlePointerDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
    }
  }, [menuOpen])

  useEffect(() => {
    if (!panelOpen || !libraryScrollRef.current) {
      return
    }

    libraryScrollRef.current.scrollTop = 0
  }, [panelOpen])

  function openCreatePanel() {
    setDraftMetricKeys([...selectedMetricKeys])
    setSaveAsCommon(false)
    setDraftSchemeName('')
    setPanelMode('create')
    setEditingSchemeId(null)
    setPanelMessage(null)
    setMenuMessage(null)
    setMenuOpen(false)
    setPanelOpen(true)
  }

  function openEditPanel(schemeId: string) {
    const targetScheme = customSchemes.find((scheme) => scheme.id === schemeId)
    if (!targetScheme) {
      return
    }

    setDraftMetricKeys([...targetScheme.selectedMetrics])
    setSaveAsCommon(true)
    setDraftSchemeName(targetScheme.name)
    setPanelMode('edit')
    setEditingSchemeId(targetScheme.id)
    setPanelMessage(null)
    setMenuMessage(null)
    setMenuOpen(false)
    setPanelOpen(true)
  }

  function closeConfigPanel() {
    setPanelOpen(false)
    setPanelMessage(null)
  }

  function handleSchemeApply(schemeId: string) {
    onApplyScheme(schemeId)
    setMenuOpen(false)
    setMenuMessage(null)
  }

  function handleDeleteScheme(schemeId: string, schemeName: string) {
    if (!window.confirm(`确认删除“${schemeName}”吗？`)) {
      return
    }

    const error = onDeleteScheme(schemeId)
    if (error) {
      setMenuMessage(error)
      return
    }

    setMenuMessage(null)
  }

  function handleToggleMetric(metricKey: Key) {
    setDraftMetricKeys((current) => {
      const exists = current.includes(metricKey)
      if (exists) {
        if (current.length <= 1) {
          return current
        }

        return current.filter((item) => item !== metricKey)
      }

      if (maxSelection && current.length >= maxSelection) {
        setPanelMessage(`最多选择 ${maxSelection} 个指标。`)
        return current
      }

      setPanelMessage(null)
      return [...current, metricKey]
    })
  }

  function handleConfirm() {
    if (draftMetricKeys.length === 0) {
      setPanelMessage('至少保留一个指标。')
      return
    }

    if (!saveAsCommon) {
      onApplyTemporaryScheme(draftMetricKeys)
      closeConfigPanel()
      return
    }

    if (!allowSavedSchemes) {
      onApplyTemporaryScheme(draftMetricKeys)
      closeConfigPanel()
      return
    }

    const trimmedName = draftSchemeName.trim()
    if (!trimmedName) {
      setPanelMessage('开启“保存为常用指标”后必须填写方案名称。')
      return
    }

    const error =
      panelMode === 'edit' && editingSchemeId
        ? onOverwriteScheme(editingSchemeId, trimmedName, draftMetricKeys)
        : onCreateScheme(trimmedName, draftMetricKeys)

    if (error) {
      setPanelMessage(error)
      return
    }

    closeConfigPanel()
  }

  return (
    <>
      <div ref={rootRef} className="overview-metric-toolbar">
        <span className="overview-table__count">
          当前方案：{activeSchemeName}
          {activeSchemeSource === 'temporary' ? '（临时）' : ''}
        </span>

        <div className="overview-metric-entry">
          <button
            type="button"
            className="overview-link-button"
            onClick={() => {
              setMenuOpen((current) => !current)
              setMenuMessage(null)
            }}
          >
            {entryLabel}（{selectedMetricKeys.length}）
          </button>

          {menuOpen ? (
            <div className="overview-metric-menu" role="menu" aria-label="指标筛选方案列表">
              <div className="overview-metric-menu__summary">
                <span className="overview-metric-menu__summary-label">当前生效</span>
                <strong>{activeSchemeName}</strong>
                {activeSchemeSource === 'temporary' ? (
                  <span className="overview-metric-menu__badge">临时方案</span>
                ) : null}
              </div>

              <div className="overview-metric-menu__scroll">
                <section className="overview-metric-menu__section">
                  <div className="overview-metric-menu__section-title">默认方案</div>
                  <button
                    type="button"
                    className={`overview-metric-menu__item ${
                      activeSchemeSource !== 'temporary' && activeSchemeId === defaultScheme.id
                        ? 'is-active'
                        : ''
                    }`}
                    onClick={() => handleSchemeApply(defaultScheme.id)}
                  >
                    <span>{defaultScheme.name}</span>
                  </button>
                </section>

                {allowSavedSchemes ? (
                  <section className="overview-metric-menu__section">
                    <div className="overview-metric-menu__section-title">自定义模板</div>
                    {customSchemes.length > 0 ? (
                      <div className="overview-metric-menu__list">
                        {customSchemes.map((scheme) => (
                          <div
                            key={scheme.id}
                            className={`overview-metric-menu__custom-row ${
                              activeSchemeSource !== 'temporary' && activeSchemeId === scheme.id
                                ? 'is-active'
                                : ''
                            }`}
                          >
                            <button
                              type="button"
                              className="overview-metric-menu__item"
                              onClick={() => handleSchemeApply(scheme.id)}
                            >
                              <span>{scheme.name}</span>
                            </button>

                            <div className="overview-metric-menu__actions">
                              <button
                                type="button"
                                className="overview-table__icon-btn"
                                aria-label={`修改 ${scheme.name}`}
                                onClick={() => openEditPanel(scheme.id)}
                              >
                                改
                              </button>
                              <button
                                type="button"
                                className="overview-table__icon-btn"
                                aria-label={`删除 ${scheme.name}`}
                                onClick={() => handleDeleteScheme(scheme.id, scheme.name)}
                              >
                                删
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="overview-metric-menu__empty">
                        暂无自定义模板，可通过下方“自定义指标”新增。
                      </div>
                    )}
                  </section>
                ) : null}
              </div>

              {menuMessage ? <div className="overview-inline-note">{menuMessage}</div> : null}

              <div className="overview-metric-menu__footer">
                <button
                  type="button"
                  className="overview-primary-button"
                  onClick={openCreatePanel}
                >
                  {allowSavedSchemes ? '自定义指标' : entryLabel}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {panelOpen ? (
        <div
          className={[
            'overview-modal-layer',
            panelScope === 'workbench' ? 'overview-modal-layer--workbench' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          role="presentation"
        >
          <button
            type="button"
            className="overview-modal__backdrop"
            aria-label="关闭指标配置"
            onClick={closeConfigPanel}
          />

          <div
            className={[
              'overview-modal',
              'overview-modal--metric-picker',
              compact ? 'overview-modal--metric-picker-compact' : '',
              panelScope === 'workbench' ? 'overview-modal--workbench-scope' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            role="dialog"
            aria-modal="true"
          >
            <div className="overview-modal__header">
              <div className="overview-modal__header-main">
                <span className="overview-modal__eyebrow">CUSTOM METRICS</span>
                <h3 className="overview-modal__title">
                  {panelMode === 'edit' ? '修改自定义模板' : modalTitle}
                </h3>
                <p className="overview-modal__hint">
                  {modalHint}
                </p>
              </div>

              <button
                type="button"
                className="overview-link-button"
                onClick={closeConfigPanel}
              >
                关闭
              </button>
            </div>

            <div className="overview-modal__body">
              <section className="overview-modal__section overview-metric-config overview-metric-config--full">
                <div className="overview-metric-library">
                  <div className="overview-panel__header">
                    <div>
                      <h4 className="overview-modal__section-title">全部指标</h4>
                    </div>
                  </div>

                  <div ref={libraryScrollRef} className="overview-metric-library__scroll">
                    {groupedMetrics.map((group) => (
                      <section key={group.group} className="overview-metric-group">
                        <div className="overview-metric-group__title">{group.group}</div>
                        <div className="overview-metric-group__grid">
                          {group.metrics.map((metric) => {
                            const checked = selectedSet.has(metric.key)
                            const disabled = metric.availability === 'unavailable'

                            return (
                              <label
                                key={metric.key}
                                className={`overview-metric-option ${
                                  checked ? 'is-checked' : ''
                                } ${disabled ? 'is-disabled' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={disabled}
                                  onChange={() => handleToggleMetric(metric.key)}
                                />
                                <span className="overview-metric-option__text">
                                  <span>{metric.label}</span>
                                  {disabled && metric.availabilityNote ? (
                                    <small>{metric.availabilityNote}</small>
                                  ) : null}
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>

                <div className="overview-metric-selected">
                  <div className="overview-panel__header">
                    <div>
                      <h4 className="overview-modal__section-title">
                        已选择指标（{draftMetricKeys.length}）
                      </h4>
                    </div>
                  </div>

                  <div className="overview-metric-selected__list">
                    {draftMetricKeys.map((metricKey, index) => {
                      const option = metricOptionMap.get(metricKey)
                      if (!option) {
                        return null
                      }

                      return (
                        <div key={metricKey} className="overview-metric-selected__item">
                          <div className="overview-metric-selected__main">
                            <span className="overview-metric-selected__index">{index + 1}</span>
                            <div>
                              <div className="overview-metric-selected__label">{option.label}</div>
                              <div className="overview-metric-selected__group">{option.group}</div>
                            </div>
                          </div>

                          <div className="overview-metric-selected__actions">
                            <button
                              type="button"
                              className="overview-table__icon-btn"
                              onClick={() =>
                                setDraftMetricKeys((current) => moveMetric(current, metricKey, 'up'))
                              }
                              disabled={index === 0}
                              aria-label={`上移 ${option.label}`}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="overview-table__icon-btn"
                              onClick={() =>
                                setDraftMetricKeys((current) => moveMetric(current, metricKey, 'down'))
                              }
                              disabled={index === draftMetricKeys.length - 1}
                              aria-label={`下移 ${option.label}`}
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              className="overview-table__icon-btn"
                              onClick={() => handleToggleMetric(metricKey)}
                              disabled={draftMetricKeys.length <= 1}
                              aria-label={`移除 ${option.label}`}
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </section>

              {panelMessage ? <div className="overview-inline-note">{panelMessage}</div> : null}
            </div>

            <div
              className={[
                'overview-modal__footer',
                allowSavedSchemes ? '' : 'overview-modal__footer--simple',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {allowSavedSchemes ? (
                <>
                  <label className="overview-metric-save-toggle">
                    <input
                      type="checkbox"
                      checked={saveAsCommon}
                      onChange={(event) => setSaveAsCommon(event.target.checked)}
                    />
                    <span>保存为常用指标</span>
                  </label>

                  <label className="overview-metric-save-name">
                    <span className="overview-toolbar__label">方案名称</span>
                    <input
                      className="overview-input"
                      type="text"
                      value={draftSchemeName}
                      maxLength={SCHEME_NAME_LIMIT}
                      disabled={!saveAsCommon}
                      placeholder="请输入方案名称"
                      onChange={(event) => setDraftSchemeName(event.target.value.slice(0, SCHEME_NAME_LIMIT))}
                    />
                    <small>{draftSchemeName.length}/{SCHEME_NAME_LIMIT}</small>
                  </label>
                </>
              ) : null}

              <div className="overview-modal__footer-hint">
                {!allowSavedSchemes
                  ? temporaryHint
                  : !saveAsCommon
                  ? '关闭保存后，本次配置仅临时使用，不会进入模板列表。'
                  : panelMode === 'edit'
                    ? '当前为修改模式，确定后将覆盖保存原自定义模板。'
                    : '开启保存后会写入本地模板列表，下次可直接复用。'}
              </div>

              <div className="overview-modal__footer-actions">
                <button
                  type="button"
                  className="overview-link-button"
                  onClick={closeConfigPanel}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="overview-primary-button"
                  onClick={handleConfirm}
                >
                  确定
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export default OverviewMetricSelector
