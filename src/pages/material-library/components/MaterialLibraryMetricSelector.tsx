import { useEffect, useMemo, useRef, useState } from 'react'

import type { MetricScheme } from '../../overview/utils/metricSchemeStorage'
import {
  MATERIAL_LIBRARY_METRIC_GROUP_ORDER,
  MATERIAL_LIBRARY_METRIC_OPTIONS,
} from '../constants'
import type { MaterialLibraryMetricKey } from '../types'

const SCHEME_NAME_LIMIT = 20

interface MaterialLibraryMetricSelectorProps {
  defaultScheme: MetricScheme<MaterialLibraryMetricKey>
  customSchemes: MetricScheme<MaterialLibraryMetricKey>[]
  activeSchemeId: string
  activeSchemeName: string
  activeSchemeSource: MetricScheme<MaterialLibraryMetricKey>['source']
  selectedMetricKeys: MaterialLibraryMetricKey[]
  onApplyMetricScheme: (schemeId: string) => void
  onApplyTemporaryMetricScheme: (metricKeys: MaterialLibraryMetricKey[]) => void
  onCreateMetricScheme: (name: string, metricKeys: MaterialLibraryMetricKey[]) => string | null
  onOverwriteMetricScheme: (
    schemeId: string,
    name: string,
    metricKeys: MaterialLibraryMetricKey[],
  ) => string | null
  onDeleteMetricScheme: (schemeId: string) => string | null
}

type PanelMode = 'create' | 'edit'

function moveMetric(
  metricKeys: MaterialLibraryMetricKey[],
  targetKey: MaterialLibraryMetricKey,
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

export default function MaterialLibraryMetricSelector({
  defaultScheme,
  customSchemes,
  activeSchemeId,
  activeSchemeName,
  activeSchemeSource,
  selectedMetricKeys,
  onApplyMetricScheme,
  onApplyTemporaryMetricScheme,
  onCreateMetricScheme,
  onOverwriteMetricScheme,
  onDeleteMetricScheme,
}: MaterialLibraryMetricSelectorProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [menuMessage, setMenuMessage] = useState<string | null>(null)
  const [panelMessage, setPanelMessage] = useState<string | null>(null)
  const [draftMetricKeys, setDraftMetricKeys] = useState<MaterialLibraryMetricKey[]>(selectedMetricKeys)
  const [saveAsCommon, setSaveAsCommon] = useState(false)
  const [draftSchemeName, setDraftSchemeName] = useState('')
  const [panelMode, setPanelMode] = useState<PanelMode>('create')
  const [editingSchemeId, setEditingSchemeId] = useState<string | null>(null)

  const groupedMetrics = useMemo(
    () => MATERIAL_LIBRARY_METRIC_GROUP_ORDER.map((groupName) => ({
      groupName,
      metrics: MATERIAL_LIBRARY_METRIC_OPTIONS.filter((item) => item.group === groupName),
    })).filter((group) => group.metrics.length > 0),
    [],
  )
  const metricOptionMap = useMemo(
    () => new Map(MATERIAL_LIBRARY_METRIC_OPTIONS.map((item) => [item.key, item])),
    [],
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

  function closePanel() {
    setPanelOpen(false)
    setPanelMessage(null)
  }

  function handleApplyScheme(schemeId: string) {
    onApplyMetricScheme(schemeId)
    setMenuOpen(false)
    setMenuMessage(null)
  }

  function handleDeleteScheme(schemeId: string, schemeName: string) {
    if (!window.confirm(`确认删除“${schemeName}”吗？`)) {
      return
    }

    const error = onDeleteMetricScheme(schemeId)
    if (error) {
      setMenuMessage(error)
      return
    }

    setMenuMessage(null)
  }

  function handleToggleMetric(metricKey: MaterialLibraryMetricKey) {
    setDraftMetricKeys((current) => {
      const exists = current.includes(metricKey)
      if (exists) {
        if (current.length <= 1) {
          return current
        }
        return current.filter((item) => item !== metricKey)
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
      onApplyTemporaryMetricScheme(draftMetricKeys)
      closePanel()
      return
    }

    const trimmedName = draftSchemeName.trim()
    if (!trimmedName) {
      setPanelMessage('保存为模板时必须填写方案名称。')
      return
    }

    const error =
      panelMode === 'edit' && editingSchemeId
        ? onOverwriteMetricScheme(editingSchemeId, trimmedName, draftMetricKeys)
        : onCreateMetricScheme(trimmedName, draftMetricKeys)

    if (error) {
      setPanelMessage(error)
      return
    }

    closePanel()
  }

  return (
    <>
      <div ref={rootRef} className="material-library-metric-toolbar">
        <span className="material-library-metric-toolbar__meta">
          当前方案：{activeSchemeName}{activeSchemeSource === 'temporary' ? '（临时）' : ''}
        </span>

        <div className="material-library-metric-entry">
          <button
            type="button"
            className="material-library-metric-entry__button"
            onClick={() => {
              setMenuOpen((current) => !current)
              setMenuMessage(null)
            }}
          >
            指标筛选（{selectedMetricKeys.length}）
          </button>

          {menuOpen ? (
            <div className="material-library-metric-menu" role="menu" aria-label="指标筛选方案列表">
              <div className="material-library-metric-menu__summary">
                <span className="material-library-metric-menu__summary-label">当前生效</span>
                <strong>{activeSchemeName}</strong>
                {activeSchemeSource === 'temporary' ? (
                  <span className="material-library-metric-menu__badge">临时方案</span>
                ) : null}
              </div>

              <div className="material-library-metric-menu__scroll">
                <section className="material-library-metric-menu__section">
                  <div className="material-library-metric-menu__section-title">默认方案</div>
                  <button
                    type="button"
                    className={[
                      'material-library-metric-menu__item',
                      activeSchemeSource !== 'temporary' && activeSchemeId === defaultScheme.id
                        ? 'is-active'
                        : '',
                    ].filter(Boolean).join(' ')}
                    onClick={() => handleApplyScheme(defaultScheme.id)}
                  >
                    <span>{defaultScheme.name}</span>
                  </button>
                </section>

                <section className="material-library-metric-menu__section">
                  <div className="material-library-metric-menu__section-title">自定义模板</div>
                  {customSchemes.length > 0 ? (
                    <div className="material-library-metric-menu__list">
                      {customSchemes.map((scheme) => (
                        <div
                          key={scheme.id}
                          className={[
                            'material-library-metric-menu__custom-row',
                            activeSchemeSource !== 'temporary' && activeSchemeId === scheme.id
                              ? 'is-active'
                              : '',
                          ].filter(Boolean).join(' ')}
                        >
                          <button
                            type="button"
                            className="material-library-metric-menu__item"
                            onClick={() => handleApplyScheme(scheme.id)}
                          >
                            <span>{scheme.name}</span>
                          </button>
                          <div className="material-library-metric-menu__actions">
                            <button
                              type="button"
                              className="material-library-table__icon-button"
                              onClick={() => openEditPanel(scheme.id)}
                            >
                              改
                            </button>
                            <button
                              type="button"
                              className="material-library-table__icon-button"
                              onClick={() => handleDeleteScheme(scheme.id, scheme.name)}
                            >
                              删
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="material-library-metric-menu__empty">
                      暂无自定义模板，可以通过下方入口新建。
                    </div>
                  )}
                </section>
              </div>

              {menuMessage ? <div className="material-library-inline-note">{menuMessage}</div> : null}

              <div className="material-library-metric-menu__footer">
                <button
                  type="button"
                  className="material-library-primary-button"
                  onClick={openCreatePanel}
                >
                  自定义指标
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {panelOpen ? (
        <div className="material-library-modal-layer" role="presentation">
          <button
            type="button"
            className="material-library-modal__backdrop"
            aria-label="关闭指标筛选"
            onClick={closePanel}
          />

          <div className="material-library-modal material-library-modal--metric-selector" role="dialog" aria-modal="true">
            <div className="material-library-modal__header">
              <div>
                <div className="material-library-workbench__eyebrow">METRIC SCHEME</div>
                <h3 className="material-library-modal__title">
                  {panelMode === 'edit' ? '修改自定义模板' : '自定义指标'}
                </h3>
                <p className="material-library-modal__hint">
                  和 overview 一样，这里既可以临时调整展示列，也可以保存为常用模板复用。
                </p>
              </div>

              <button
                type="button"
                className="material-library-secondary-button"
                onClick={closePanel}
              >
                关闭
              </button>
            </div>

            <div className="material-library-modal__body">
              <section className="material-library-metric-config">
                <div className="material-library-metric-library">
                  <div className="material-library-panel__header material-library-panel__header--compact">
                    <div>
                      <h4 className="material-library-panel__title">全部指标</h4>
                    </div>
                  </div>

                  <div className="material-library-metric-library__scroll">
                    {groupedMetrics.map((group) => (
                      <section key={group.groupName} className="material-library-metric-group">
                        <div className="material-library-metric-group__title">{group.groupName}</div>
                        <div className="material-library-metric-group__grid">
                          {group.metrics.map((metric) => {
                            const checked = selectedSet.has(metric.key)
                            return (
                              <label
                                key={metric.key}
                                className={[
                                  'material-library-metric-option',
                                  checked ? 'is-checked' : '',
                                ].filter(Boolean).join(' ')}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleMetric(metric.key)}
                                />
                                <span className="material-library-metric-option__text">
                                  <span>{metric.label}</span>
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>

                <div className="material-library-metric-selected">
                  <div className="material-library-panel__header material-library-panel__header--compact">
                    <div>
                      <h4 className="material-library-panel__title">已选择指标（{draftMetricKeys.length}）</h4>
                    </div>
                  </div>

                  <div className="material-library-metric-selected__list">
                    {draftMetricKeys.map((metricKey, index) => {
                      const option = metricOptionMap.get(metricKey)
                      if (!option) {
                        return null
                      }

                      return (
                        <div key={metricKey} className="material-library-metric-selected__item">
                          <div className="material-library-metric-selected__main">
                            <span className="material-library-metric-selected__index">{index + 1}</span>
                            <div>
                              <div className="material-library-metric-selected__label">{option.label}</div>
                              <div className="material-library-metric-selected__group">{option.group}</div>
                            </div>
                          </div>

                          <div className="material-library-metric-selected__actions">
                            <button
                              type="button"
                              className="material-library-table__icon-button"
                              onClick={() => setDraftMetricKeys((current) => moveMetric(current, metricKey, 'up'))}
                              disabled={index === 0}
                            >
                              上
                            </button>
                            <button
                              type="button"
                              className="material-library-table__icon-button"
                              onClick={() => setDraftMetricKeys((current) => moveMetric(current, metricKey, 'down'))}
                              disabled={index === draftMetricKeys.length - 1}
                            >
                              下
                            </button>
                            <button
                              type="button"
                              className="material-library-table__icon-button"
                              onClick={() => handleToggleMetric(metricKey)}
                              disabled={draftMetricKeys.length <= 1}
                            >
                              移
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </section>

              {panelMessage ? <div className="material-library-inline-note">{panelMessage}</div> : null}
            </div>

            <div className="material-library-modal__footer">
              <label className="material-library-metric-save-toggle">
                <input
                  type="checkbox"
                  checked={saveAsCommon}
                  onChange={(event) => setSaveAsCommon(event.target.checked)}
                />
                <span>保存为常用模板</span>
              </label>

              <label className="material-library-metric-save-name">
                <span className="material-library-toolbar__label">方案名称</span>
                <input
                  className="material-library-input"
                  type="text"
                  value={draftSchemeName}
                  maxLength={SCHEME_NAME_LIMIT}
                  disabled={!saveAsCommon}
                  placeholder="请输入方案名称"
                  onChange={(event) => setDraftSchemeName(event.target.value.slice(0, SCHEME_NAME_LIMIT))}
                />
                <small>{draftSchemeName.length}/{SCHEME_NAME_LIMIT}</small>
              </label>

              <div className="material-library-modal__footer-hint">
                {!saveAsCommon
                  ? '不保存时，本次设置仅临时生效。'
                  : panelMode === 'edit'
                    ? '当前为修改模式，确认后会覆盖原有自定义模板。'
                    : '保存后会进入模板列表，后续可以直接复用。'}
              </div>

              <div className="material-library-modal__footer-actions">
                <button
                  type="button"
                  className="material-library-secondary-button"
                  onClick={closePanel}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="material-library-primary-button"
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
