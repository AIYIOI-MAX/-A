import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
} from 'react'
import { buildDefaultOverviewFilters } from '../../overview/constants'
import {
  fetchOverviewMaterialDetail,
  fetchOverviewMaterials,
} from '../../overview/services/materialService'
import type {
  OverviewFilters,
  OverviewMaterialDetail,
  OverviewMaterialRecord,
} from '../../overview/types'
import { MATERIAL_LIBRARY_VIDEO_DRAWER_PAGE_SIZE } from '../constants'
import { upsertMaterialLibraryClassification } from '../services/api'
import type {
  MaterialLibraryTypeDrawerTarget,
  MaterialLibraryVideoNode,
} from '../types'
import { formatInteger, toDateRangeFromMonths } from '../utils/format'
import MaterialLibraryDetailDrawer from './MaterialLibraryDetailDrawer'

type MaterialLibraryManualMetadata = {
  canonicalMaterialName: string
  primaryMaterialName: string
  manualType: string
  copywriterName: string
  editorName: string
}

type MaterialLibraryEditableMetadata = {
  manualType: string
  copywriterName: string
  editorName: string
}

interface MaterialLibraryOverviewModalProps {
  target: MaterialLibraryTypeDrawerTarget | null
  startMonth: string
  endMonth: string
  publishMonth: string[]
  onClose: () => void
  onReloadPage: () => void
}

type MaterialLibraryGroupedMetaEditorProps = {
  metadata: MaterialLibraryManualMetadata | null
  onSave: (nextValues: MaterialLibraryEditableMetadata) => Promise<void> | void
}

function buildOverviewFilters(
  startMonth: string,
  endMonth: string,
  selectedModule: string,
): OverviewFilters {
  const defaultFilters = buildDefaultOverviewFilters()
  const { startDate, endDate } = toDateRangeFromMonths(startMonth, endMonth)

  return {
    ...defaultFilters,
    startDate,
    endDate,
    judgmentDate: endDate,
    selectedModule: selectedModule || 'all',
    selectedType: 'all',
  }
}

function buildFallbackOverviewMaterialRecord(
  video: MaterialLibraryVideoNode,
): OverviewMaterialRecord {
  return {
    canonicalMaterialName: video.canonicalMaterialName,
    primaryMaterialName: video.primaryMaterialName,
    materialIdCount: video.materialIdCount,
    typeName: video.rawTypeName || null,
    moduleName: video.moduleName || null,
    firstOnlineDate: video.firstOnlineDate,
    lastOnlineDate: video.lastOnlineDate,
    status: '上线',
    tag: '探索',
    tagHoverReason: '',
    decisionAction: '',
    decisionConclusion: '',
    evaluationStage: '冷启动',
    frontlineScore: 0,
    scaleScore: 0,
    finalScore: null,
    spend: video.summary.spend,
    impressions: video.summary.impressions,
    messageEntry: video.summary.messageEntry,
    messageOpen: video.summary.messageOpen,
    messageLead: video.summary.messageLead,
    totalLead: video.summary.messageLead,
    newLead: null,
    validLead: video.summary.validLead,
    duplicateLead: null,
    invalidLead: null,
    profileCreate: video.summary.profileCreate,
    addV: null,
    firstVisit: video.summary.totalVisit,
    firstDeal: video.summary.totalDeal,
    firstRevenue: video.summary.totalRevenue,
    repeatVisit: null,
    repeatDeal: null,
    repeatRevenue: null,
    newRevenue: video.summary.totalRevenue,
    dealUnitPrice: null,
    roi: video.summary.roi,
    play5s: null,
    play50Percent: null,
    completePlayRate: video.summary.completePlayRate,
    ctr: video.summary.ctr,
    conversionRate: video.summary.conversionRate,
    entryRate: null,
    openRate: video.summary.openRate,
    leadRate: video.summary.leadRate,
    invalidRate: null,
    validRate: video.summary.validRate,
    addVRate: null,
    duplicateRate: null,
    visitRate: null,
    dealRate: null,
    cpm: null,
    clickCost: null,
    costPerLead: video.summary.costPerLead,
    costPerValidLead: null,
    profileCost: null,
    costPerAddV: null,
    costPerVisit: null,
    costPerDeal: video.summary.costPerDeal,
    threeSecondRate: video.summary.threeSecondRate,
    newCustomerVisit: video.summary.totalVisit,
    newCustomerDeal: video.summary.totalDeal,
    newCustomerRevenue: video.summary.totalRevenue,
  }
}

function buildMetadataMap(videos: MaterialLibraryVideoNode[]) {
  return videos.reduce<Record<string, MaterialLibraryManualMetadata>>((result, video) => {
    result[video.canonicalMaterialName] = {
      canonicalMaterialName: video.canonicalMaterialName,
      primaryMaterialName: video.primaryMaterialName,
      manualType: video.manualType,
      copywriterName: video.copywriterName,
      editorName: video.editorName,
    }
    return result
  }, {})
}

function buildMaterialOrderMap(videos: MaterialLibraryVideoNode[]) {
  return new Map(videos.map((video, index) => [video.canonicalMaterialName, index]))
}

const NATURAL_DAY_IN_MS = 24 * 60 * 60 * 1000

function formatInlineMetaCount(value: number | null | undefined, unit: string) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return `${formatInteger(value)} ${unit}`
}

function formatInlineScore(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return value.toFixed(1)
}

function parseNaturalDate(value: string | null | undefined) {
  if (typeof value !== 'string') {
    return null
  }

  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) {
    return null
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const parsed = new Date(year, month - 1, day)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function matchesPublishMonth(
  firstOnlineDate: string | null | undefined,
  publishMonth: string[],
) {
  if (!publishMonth || publishMonth.length === 0) {
    return true
  }

  const targetMonth = firstOnlineDate?.slice(0, 7)
  return targetMonth ? publishMonth.includes(targetMonth) : false
}

function formatInlineExistenceDays(
  firstOnlineDate: string | null | undefined,
  lastOnlineDate: string | null | undefined,
) {
  const firstDate = parseNaturalDate(firstOnlineDate)
  const lastDate = parseNaturalDate(lastOnlineDate)

  if (!firstDate || !lastDate) {
    return '--'
  }

  const startDate = firstDate.getTime() <= lastDate.getTime() ? firstDate : lastDate
  const endDate = firstDate.getTime() <= lastDate.getTime() ? lastDate : firstDate
  const dayCount = Math.floor((endDate.getTime() - startDate.getTime()) / NATURAL_DAY_IN_MS) + 1

  return `${formatInteger(dayCount)} 天`
}

function getEditableMetadataDraft(metadata: MaterialLibraryManualMetadata | null) {
  return {
    manualType: metadata?.manualType ?? '',
    copywriterName: metadata?.copywriterName ?? '',
    editorName: metadata?.editorName ?? '',
  }
}

function formatEditableMetaValue(value: string | null | undefined) {
  if (typeof value !== 'string') {
    return '-'
  }

  const trimmed = value.trim()
  return trimmed || '-'
}

function buildFieldStyle(
  value: string | null | undefined,
  minChars: number,
  maxChars: number,
): CSSProperties {
  const trimmedLength = typeof value === 'string' ? value.trim().length : 0
  const slotChars = Math.min(Math.max(trimmedLength + 2, minChars), maxChars)

  return {
    '--material-library-meta-slot-width': `${slotChars}ch`,
  } as CSSProperties
}

function MaterialLibraryGroupedMetaEditor({
  metadata,
  onSave,
}: MaterialLibraryGroupedMetaEditorProps) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState(() => getEditableMetadataDraft(metadata))
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!editing) {
      setDraft(getEditableMetadataDraft(metadata))
    }
  }, [editing, metadata])

  function handleStartEditing() {
    setDraft(getEditableMetadataDraft(metadata))
    setEditing(true)
  }

  function handleCancelEditing() {
    setEditing(false)
    setDraft(getEditableMetadataDraft(metadata))
  }

  async function commit() {
    const currentDraft = getEditableMetadataDraft(metadata)
    const nextDraft = {
      manualType: draft.manualType.trim(),
      copywriterName: draft.copywriterName.trim(),
      editorName: draft.editorName.trim(),
    }

    if (
      nextDraft.manualType === currentDraft.manualType.trim()
      && nextDraft.copywriterName === currentDraft.copywriterName.trim()
      && nextDraft.editorName === currentDraft.editorName.trim()
    ) {
      setEditing(false)
      setDraft(currentDraft)
      return
    }

    try {
      setSaving(true)
      await onSave(nextDraft)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    const nextTarget = event.relatedTarget as Node | null
    if (nextTarget && containerRef.current?.contains(nextTarget)) {
      return
    }

    void commit()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      void commit()
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      handleCancelEditing()
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        className="material-library-overview-meta-group"
        onDoubleClick={handleStartEditing}
      >
        <span
          className="material-library-overview-meta-group__field"
          style={buildFieldStyle(metadata?.manualType, 6, 22)}
        >
          <span className="material-library-overview-meta-group__label">类型：</span>
          <span className="material-library-overview-meta-group__slot">
            <strong className="material-library-overview-meta-group__value">
              {formatEditableMetaValue(metadata?.manualType)}
            </strong>
          </span>
        </span>

        <span
          className="material-library-overview-meta-group__field"
          style={buildFieldStyle(metadata?.copywriterName, 4, 16)}
        >
          <span className="material-library-overview-meta-group__label">内容：</span>
          <span className="material-library-overview-meta-group__slot">
            <strong className="material-library-overview-meta-group__value">
              {formatEditableMetaValue(metadata?.copywriterName)}
            </strong>
          </span>
        </span>

        <span
          className="material-library-overview-meta-group__field"
          style={buildFieldStyle(metadata?.editorName, 3, 12)}
        >
          <span className="material-library-overview-meta-group__label">剪辑：</span>
          <span className="material-library-overview-meta-group__slot">
            <strong className="material-library-overview-meta-group__value">
              {formatEditableMetaValue(metadata?.editorName)}
            </strong>
          </span>
        </span>
      </button>
    )
  }

  return (
    <div
      ref={containerRef}
      className="material-library-overview-meta-group is-editing"
      onBlur={handleBlur}
    >
      <label
        className="material-library-overview-meta-group__field"
        style={buildFieldStyle(draft.manualType, 6, 22)}
      >
        <span className="material-library-overview-meta-group__label">类型：</span>
        <input
          className="material-library-overview-meta-group__input"
          type="text"
          value={draft.manualType}
          placeholder="填写类型"
          autoFocus
          disabled={saving}
          onChange={(event) =>
            setDraft((current) => ({ ...current, manualType: event.target.value }))
          }
          onKeyDown={handleKeyDown}
        />
      </label>

      <label
        className="material-library-overview-meta-group__field"
        style={buildFieldStyle(draft.copywriterName, 4, 16)}
      >
        <span className="material-library-overview-meta-group__label">内容：</span>
        <input
          className="material-library-overview-meta-group__input"
          type="text"
          value={draft.copywriterName}
          placeholder="填写内容"
          disabled={saving}
          onChange={(event) =>
            setDraft((current) => ({ ...current, copywriterName: event.target.value }))
          }
          onKeyDown={handleKeyDown}
        />
      </label>

      <label
        className="material-library-overview-meta-group__field"
        style={buildFieldStyle(draft.editorName, 3, 12)}
      >
        <span className="material-library-overview-meta-group__label">剪辑：</span>
        <input
          className="material-library-overview-meta-group__input"
          type="text"
          value={draft.editorName}
          placeholder="填写剪辑"
          disabled={saving}
          onChange={(event) =>
            setDraft((current) => ({ ...current, editorName: event.target.value }))
          }
          onKeyDown={handleKeyDown}
        />
      </label>
    </div>
  )
}

export default function MaterialLibraryOverviewModal({
  target,
  startMonth,
  endMonth,
  publishMonth,
  onClose,
  onReloadPage,
}: MaterialLibraryOverviewModalProps) {
  const [materials, setMaterials] = useState<OverviewMaterialRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedCanonicalMaterialName, setSelectedCanonicalMaterialName] =
    useState<string | null>(null)
  const [materialDetail, setMaterialDetail] = useState<OverviewMaterialDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailErrorMessage, setDetailErrorMessage] = useState<string | null>(null)
  const [detailReloadSeed, setDetailReloadSeed] = useState(0)
  const [reloadSeed, setReloadSeed] = useState(0)
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null)
  const [materialMetadataMap, setMaterialMetadataMap] = useState<
    Record<string, MaterialLibraryManualMetadata>
  >({})

  const targetVideos = useMemo(
    () => (target?.typeNode.videos ?? []).filter((video) =>
      matchesPublishMonth(video.firstOnlineDate, publishMonth)),
    [publishMonth, target?.typeNode.videos],
  )
  const materialOrderMap = useMemo(() => buildMaterialOrderMap(targetVideos), [targetVideos])
  const canonicalMaterialNameSet = useMemo(
    () => new Set(targetVideos.map((video) => video.canonicalMaterialName)),
    [targetVideos],
  )
  const pageCount = Math.max(
    1,
    Math.ceil(materials.length / MATERIAL_LIBRARY_VIDEO_DRAWER_PAGE_SIZE),
  )
  const safePage = Math.min(currentPage, pageCount)
  const pageItems = useMemo(() => {
    const startIndex = (safePage - 1) * MATERIAL_LIBRARY_VIDEO_DRAWER_PAGE_SIZE
    return materials.slice(startIndex, startIndex + MATERIAL_LIBRARY_VIDEO_DRAWER_PAGE_SIZE)
  }, [materials, safePage])

  useEffect(() => {
    if (!target) {
      setMaterials([])
      setSelectedCanonicalMaterialName(null)
      setMaterialMetadataMap({})
      return
    }

    setCurrentPage(1)
    setSelectedCanonicalMaterialName(target.typeNode.videos[0]?.canonicalMaterialName ?? null)
    setMaterialMetadataMap(buildMetadataMap(target.typeNode.videos))
    setSaveErrorMessage(null)
  }, [target])

  useEffect(() => {
    if (!target || !startMonth || !endMonth) {
      return
    }

    let active = true
    const currentTarget = target
    const overviewFilters = buildOverviewFilters(startMonth, endMonth, currentTarget.moduleName)
    setLoading(true)
    setErrorMessage(null)

    async function loadMaterials() {
      try {
        const response = await fetchOverviewMaterials(overviewFilters)
        if (!active) {
          return
        }

        const previewMap = new Map(
          response
            .filter((item) => matchesPublishMonth(item.firstOnlineDate, publishMonth))
            .filter((item) => canonicalMaterialNameSet.has(item.canonicalMaterialName))
            .map((item) => [item.canonicalMaterialName, item]),
        )
        const nextMaterials = currentTarget.typeNode.videos.map(
          (video) =>
            previewMap.get(video.canonicalMaterialName) ?? buildFallbackOverviewMaterialRecord(video),
        )

        nextMaterials.sort((left, right) => {
          const leftOrder =
            materialOrderMap.get(left.canonicalMaterialName) ?? Number.MAX_SAFE_INTEGER
          const rightOrder =
            materialOrderMap.get(right.canonicalMaterialName) ?? Number.MAX_SAFE_INTEGER
          return leftOrder - rightOrder
        })

        setMaterials(nextMaterials)
      } catch (error) {
        if (!active) {
          return
        }

        setMaterials(
          currentTarget.typeNode.videos.map((video) => buildFallbackOverviewMaterialRecord(video)),
        )
        setErrorMessage(
          error instanceof Error
            ? error.message
            : '素材详情工作台加载失败，请稍后重试。',
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadMaterials()

    return () => {
      active = false
    }
  }, [canonicalMaterialNameSet, endMonth, materialOrderMap, publishMonth, reloadSeed, startMonth, target])

  useEffect(() => {
    if (materials.length === 0) {
      return
    }

    if (!selectedCanonicalMaterialName) {
      setSelectedCanonicalMaterialName(materials[0].canonicalMaterialName)
      return
    }

    if (materials.some((item) => item.canonicalMaterialName === selectedCanonicalMaterialName)) {
      return
    }

    setSelectedCanonicalMaterialName(materials[0]?.canonicalMaterialName ?? null)
  }, [materials, selectedCanonicalMaterialName])

  const activeCanonicalMaterialName =
    selectedCanonicalMaterialName ?? materials[0]?.canonicalMaterialName ?? null

  useEffect(() => {
    if (!activeCanonicalMaterialName || !target || !startMonth || !endMonth) {
      setMaterialDetail(null)
      setDetailErrorMessage(null)
      setDetailLoading(false)
      return
    }

    let active = true
    const currentTarget = target
    const canonicalMaterialName = activeCanonicalMaterialName
    const overviewFilters = buildOverviewFilters(startMonth, endMonth, currentTarget.moduleName)
    setDetailLoading(true)
    setDetailErrorMessage(null)
    setMaterialDetail(null)

    async function loadDetail() {
      try {
        const response = await fetchOverviewMaterialDetail(
          overviewFilters,
          canonicalMaterialName,
        )
        if (!active) {
          return
        }

        setMaterialDetail(response)
      } catch (error) {
        if (!active) {
          return
        }

        setMaterialDetail(null)
        setDetailErrorMessage(
          error instanceof Error ? error.message : '素材详情加载失败，请稍后重试。',
        )
      } finally {
        if (active) {
          setDetailLoading(false)
        }
      }
    }

    void loadDetail()

    return () => {
      active = false
    }
  }, [activeCanonicalMaterialName, detailReloadSeed, endMonth, startMonth, target])

  if (!target) {
    return null
  }

  const selectedMaterialPreview =
    materials.find((item) => item.canonicalMaterialName === activeCanonicalMaterialName) ?? null
  const selectedMetadata = activeCanonicalMaterialName
    ? materialMetadataMap[activeCanonicalMaterialName]
    : null
  const effectiveMaterialDetail =
    materialDetail && selectedMetadata
      ? {
          ...materialDetail,
          manualType: selectedMetadata.manualType,
          copywriterName: selectedMetadata.copywriterName,
          editorName: selectedMetadata.editorName,
        }
      : materialDetail

  async function saveMetadata(
    canonicalMaterialName: string,
    values: MaterialLibraryEditableMetadata,
  ) {
    const current = materialMetadataMap[canonicalMaterialName]
    if (!current) {
      return
    }

    const nextMetadata = {
      ...current,
      ...values,
    }

    setSaveErrorMessage(null)
    setMaterialMetadataMap((prev) => ({
      ...prev,
      [canonicalMaterialName]: nextMetadata,
    }))

    try {
      await upsertMaterialLibraryClassification({
        canonicalMaterialName,
        primaryMaterialName: nextMetadata.primaryMaterialName,
        manualType: nextMetadata.manualType,
        copywriterName: nextMetadata.copywriterName,
        editorName: nextMetadata.editorName,
      })
      setDetailReloadSeed((currentSeed) => currentSeed + 1)
      onReloadPage()
    } catch (error) {
      setMaterialMetadataMap((prev) => ({
        ...prev,
        [canonicalMaterialName]: current,
      }))
      setSaveErrorMessage(
        error instanceof Error ? error.message : '素材维护保存失败，请稍后重试。',
      )
    }
  }

  if (loading && materials.length === 0) {
    return (
      <section className="overview-panel">
        <div className="overview-state-panel">
          <h2 className="overview-panel__title">素材详情加载中</h2>
        </div>
      </section>
    )
  }

  if (errorMessage && materials.length === 0) {
    return (
      <section className="overview-panel">
        <div className="overview-state-panel overview-state-panel--error">
          <h2 className="overview-panel__title">加载失败</h2>
          <p className="overview-state-panel__text">{errorMessage}</p>
          <button
            type="button"
            className="overview-link-button"
            onClick={() => setReloadSeed((current) => current + 1)}
          >
            重新加载
          </button>
        </div>
      </section>
    )
  }

  if (materials.length === 0) {
    return (
      <section className="overview-panel">
        <div className="overview-state-panel">
          <h2 className="overview-panel__title">暂无素材</h2>
          <p className="overview-state-panel__text">当前类型下没有可用素材。</p>
        </div>
      </section>
    )
  }

  return (
    <MaterialLibraryDetailDrawer
      filters={buildOverviewFilters(startMonth, endMonth, target.moduleName)}
      materials={pageItems}
      totalRows={materials.length}
      currentPage={safePage}
      pageCount={pageCount}
      pageSize={MATERIAL_LIBRARY_VIDEO_DRAWER_PAGE_SIZE}
      selectedCanonicalMaterialName={activeCanonicalMaterialName ?? materials[0].canonicalMaterialName}
      materialPreview={selectedMaterialPreview}
      material={effectiveMaterialDetail}
      detailLoading={detailLoading}
      detailErrorMessage={detailErrorMessage}
      onSelect={setSelectedCanonicalMaterialName}
      onPageChange={setCurrentPage}
      onRetry={() => setDetailReloadSeed((current) => current + 1)}
      onClose={onClose}
      renderDetailMetaItems={() => (
        <>
          <div className="material-library-overview-meta-layout__primary">
            <MaterialLibraryGroupedMetaEditor
              metadata={selectedMetadata}
              onSave={(nextValues) =>
                activeCanonicalMaterialName
                  ? saveMetadata(activeCanonicalMaterialName, nextValues)
                  : undefined
              }
            />
          </div>

          <div className="material-library-overview-meta-layout__secondary">
            <div className="overview-workbench__detail-meta-item">
              <span className="overview-workbench__detail-meta-label">分数：</span>
              <strong className="overview-workbench__detail-meta-value">
                {formatInlineScore(selectedMaterialPreview?.finalScore)}
              </strong>
            </div>

            <div className="overview-workbench__detail-meta-item">
              <span className="overview-workbench__detail-meta-label">存在天数：</span>
              <strong className="overview-workbench__detail-meta-value">
                {formatInlineExistenceDays(
                  selectedMaterialPreview?.firstOnlineDate,
                  selectedMaterialPreview?.lastOnlineDate,
                )}
              </strong>
            </div>

            <div className="overview-workbench__detail-meta-item">
              <span className="overview-workbench__detail-meta-label">投放天数：</span>
              <strong className="overview-workbench__detail-meta-value">
                {formatInlineMetaCount(effectiveMaterialDetail?.actualOnlineDays, '天')}
              </strong>
            </div>

            <div className="overview-workbench__detail-meta-item">
              <span className="overview-workbench__detail-meta-label">存在计划：</span>
              <strong className="overview-workbench__detail-meta-value">
                {formatInlineMetaCount(effectiveMaterialDetail?.historicalPlanCount, '个')}
              </strong>
            </div>
          </div>
        </>
      )}
      renderDetailHeaderSupplement={() =>
        saveErrorMessage ? (
          <p className="material-library-overview-meta__error">{saveErrorMessage}</p>
        ) : null
      }
    />
  )
}
