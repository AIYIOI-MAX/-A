import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import MaterialRecommendationFilters from './components/MaterialRecommendationFilters'
import MaterialRecommendationSection from './components/MaterialRecommendationSection'
import { getRecommendationHistoryLabel } from './constants'
import { useMaterialRecommendationsPage } from './hooks/useMaterialRecommendationsPage'
import type { MaterialRecommendationsFilters } from './types'
import {
  buildRecommendationEntries,
  getRecommendationDetailPath,
  getRecommendationEntryKey,
  type MaterialRecommendationQueueEntry,
  type RecommendationActionKind,
} from './viewModel'
import { writeClipboard } from './utils/clipboard'
import './styles/material-recommendations.css'
import './styles/material-recommendations-detail-panel.css'

const LIST_STATE_KEY = 'materialRecommendations:listState'
const HANDLED_STATE_KEY = 'materialRecommendations:handledKeys'
const MATERIAL_RECOMMENDATIONS_PAGE_SIZE = 20

interface MaterialRecommendationListState {
  activeActionKind?: RecommendationActionKind
  filters?: MaterialRecommendationsFilters
  showReviewOnly?: boolean
  currentPage?: number
  scrollY?: number
}

function readListState(): MaterialRecommendationListState {
  try {
    const raw = window.sessionStorage.getItem(LIST_STATE_KEY)
    return raw ? (JSON.parse(raw) as MaterialRecommendationListState) : {}
  } catch {
    return {}
  }
}

function writeListState(nextState: MaterialRecommendationListState) {
  const currentState = readListState()
  window.sessionStorage.setItem(
    LIST_STATE_KEY,
    JSON.stringify({
      ...currentState,
      ...nextState,
    }),
  )
}

function readHandledKeys() {
  try {
    const raw = window.sessionStorage.getItem(HANDLED_STATE_KEY)
    return new Set<string>(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set<string>()
  }
}

function persistHandledKeys(keys: Set<string>) {
  window.sessionStorage.setItem(HANDLED_STATE_KEY, JSON.stringify(Array.from(keys)))
}

function getMarkedMaterialNames(entries: MaterialRecommendationQueueEntry[]) {
  return Array.from(
    new Set(
      entries
        .map((entry) => entry.item.primaryMaterialName || entry.item.canonicalMaterialName)
        .filter((name): name is string => Boolean(name && name.trim())),
    ),
  )
}

function MaterialRecommendationsPage() {
  const navigate = useNavigate()
  const initialListState = useMemo(() => readListState(), [])
  const [activeActionKind, setActiveActionKind] = useState<RecommendationActionKind>(
    initialListState.activeActionKind ?? 'stop',
  )
  const [showReviewOnly, setShowReviewOnly] = useState(Boolean(initialListState.showReviewOnly))
  const [currentPage, setCurrentPage] = useState(Math.max(initialListState.currentPage ?? 1, 1))
  const [handledKeys, setHandledKeys] = useState<Set<string>>(() => readHandledKeys())
  const [copyNotice, setCopyNotice] = useState('')
  const [copyFallbackText, setCopyFallbackText] = useState('')
  const copyFallbackRef = useRef<HTMLTextAreaElement | null>(null)
  const {
    filters,
    filterOptions,
    data,
    loading,
    errorMessage,
    updateFilter,
    reload,
  } = useMaterialRecommendationsPage(initialListState.filters)

  const historyLabel = getRecommendationHistoryLabel(filters.judgmentDate)
  const queueEntries = useMemo<MaterialRecommendationQueueEntry[]>(
    () => buildRecommendationEntries(data),
    [data],
  )
  const counts = useMemo(
    () => ({
      all: queueEntries.length,
      stop: queueEntries.filter((entry) => entry.actionKind === 'stop').length,
      retry: queueEntries.filter((entry) => entry.actionKind === 'retry').length,
      review: queueEntries.filter((entry) => entry.needsReview).length,
    }),
    [queueEntries],
  )
  const resolvedActionKind =
    activeActionKind === 'stop' && counts.stop === 0 && counts.retry > 0
      ? 'retry'
      : activeActionKind === 'retry' && counts.retry === 0 && counts.stop > 0
        ? 'stop'
        : activeActionKind
  const activeFilterCounts = useMemo(
    () => ({
      all: queueEntries.filter((entry) => entry.actionKind === resolvedActionKind).length,
      review: queueEntries.filter(
        (entry) => entry.actionKind === resolvedActionKind && entry.needsReview,
      ).length,
    }),
    [queueEntries, resolvedActionKind],
  )
  const reviewFilterActive = showReviewOnly && activeFilterCounts.review > 0
  const displayedEntries = useMemo(
    () => (reviewFilterActive ? queueEntries.filter((entry) => entry.needsReview) : queueEntries),
    [queueEntries, reviewFilterActive],
  )
  const stopEntries = useMemo(
    () => displayedEntries.filter((entry) => entry.actionKind === 'stop'),
    [displayedEntries],
  )
  const retryEntries = useMemo(
    () => displayedEntries.filter((entry) => entry.actionKind === 'retry'),
    [displayedEntries],
  )
  const activeEntries = resolvedActionKind === 'stop' ? stopEntries : retryEntries
  const pageCount = Math.max(1, Math.ceil(activeEntries.length / MATERIAL_RECOMMENDATIONS_PAGE_SIZE))
  const resolvedCurrentPage = Math.min(Math.max(currentPage, 1), pageCount)
  const pagedActiveEntries = useMemo(() => {
    const startIndex = (resolvedCurrentPage - 1) * MATERIAL_RECOMMENDATIONS_PAGE_SIZE
    return activeEntries.slice(startIndex, startIndex + MATERIAL_RECOMMENDATIONS_PAGE_SIZE)
  }, [activeEntries, resolvedCurrentPage])
  const pageStart =
    activeEntries.length === 0
      ? 0
      : (resolvedCurrentPage - 1) * MATERIAL_RECOMMENDATIONS_PAGE_SIZE + 1
  const pageEnd =
    activeEntries.length === 0
      ? 0
      : Math.min(resolvedCurrentPage * MATERIAL_RECOMMENDATIONS_PAGE_SIZE, activeEntries.length)
  const handledActiveEntries = useMemo(
    () => activeEntries.filter((entry) => handledKeys.has(getRecommendationEntryKey(entry))),
    [activeEntries, handledKeys],
  )
  const activeQueueCount = resolvedActionKind === 'stop' ? counts.stop : counts.retry
  const priorityTaskText =
    counts.all > 0
      ? `当前队列：${resolvedActionKind === 'stop' ? '需要停投' : '建议上线'} ${activeQueueCount} 条`
      : '今天暂无需要处理的素材'
  const activeGroup = useMemo(
    () => ({
      actionKind: resolvedActionKind,
      title: resolvedActionKind === 'stop' ? '需要停投' : '建议上线',
      description:
        resolvedActionKind === 'stop'
          ? '优先看消耗高、ROI 低、成本高或上门断层的素材。'
          : '优先看 ROI 有支撑、成本可控、上门稳定的素材。',
      primaryActionLabel: resolvedActionKind === 'stop' ? '标记停投' : '标记上线',
      totalEntries: activeEntries.length,
      entries: pagedActiveEntries,
    }),
    [activeEntries.length, pagedActiveEntries, resolvedActionKind],
  )

  function openEntry(entry: MaterialRecommendationQueueEntry) {
    writeListState({
      filters,
      activeActionKind: resolvedActionKind,
      showReviewOnly: reviewFilterActive,
      currentPage: resolvedCurrentPage,
      scrollY: window.scrollY,
    })
    navigate(getRecommendationDetailPath(entry, filters), {
      state: { fromMaterialRecommendationsList: true },
    })
  }

  function markEntry(entry: MaterialRecommendationQueueEntry) {
    const rowKey = getRecommendationEntryKey(entry)
    setHandledKeys((current) => {
      const next = new Set(current)
      const handled = next.has(rowKey)
      if (handled) {
        next.delete(rowKey)
      } else {
        next.add(rowKey)
      }
      persistHandledKeys(next)
      setCopyNotice(
        handled
          ? entry.actionKind === 'stop'
            ? '已取消停投标记'
            : '已取消上线标记'
          : entry.actionKind === 'stop'
            ? '已标记停投待办'
            : '已标记上线待办',
      )
      return next
    })
  }

  async function copyEntry(entry: MaterialRecommendationQueueEntry) {
    try {
      await writeClipboard(entry.copyText)
      setCopyFallbackText('')
      setCopyNotice('已复制 1 条诊断摘要')
    } catch {
      setCopyFallbackText(entry.copyText)
      setCopyNotice('未直接写入剪贴板，已展开可复制文本')
    }
  }

  async function copyVisibleEntries() {
    if (handledActiveEntries.length === 0) {
      setCopyFallbackText('')
      setCopyNotice('请先标记需要复制的素材')
      return
    }

    const markedNames = getMarkedMaterialNames(handledActiveEntries)
    const copyText = markedNames.join('\r\n')

    try {
      await writeClipboard(copyText)
      setCopyFallbackText('')
      setCopyNotice(`已复制 ${markedNames.length} 个素材名`)
    } catch {
      setCopyFallbackText(copyText)
      setCopyNotice('未直接写入剪贴板，已展开素材名列表')
    }
  }

  function handleFilterChange<Key extends keyof MaterialRecommendationsFilters>(
    key: Key,
    value: MaterialRecommendationsFilters[Key],
  ) {
    setCurrentPage(1)
    updateFilter(key, value)
  }

  useEffect(() => {
    writeListState({
      activeActionKind: resolvedActionKind,
      filters,
      showReviewOnly: reviewFilterActive,
      currentPage: resolvedCurrentPage,
    })
  }, [filters, resolvedActionKind, resolvedCurrentPage, reviewFilterActive])

  useEffect(() => {
    if (currentPage === resolvedCurrentPage) {
      return
    }

    setCurrentPage(resolvedCurrentPage)
  }, [currentPage, resolvedCurrentPage])

  useEffect(() => {
    if (loading || errorMessage) {
      return undefined
    }

    const { scrollY } = readListState()
    if (typeof scrollY !== 'number' || scrollY <= 0) {
      return undefined
    }

    const timer = window.setTimeout(() => {
      window.scrollTo({ top: scrollY, behavior: 'auto' })
      writeListState({ scrollY: undefined })
    }, 80)

    return () => window.clearTimeout(timer)
  }, [errorMessage, loading])

  useEffect(() => {
    if (!copyNotice) {
      return undefined
    }

    const timer = window.setTimeout(() => {
      setCopyNotice('')
    }, 2800)

    return () => window.clearTimeout(timer)
  }, [copyNotice])

  useEffect(() => {
    if (!copyFallbackText || !copyFallbackRef.current) {
      return
    }

    copyFallbackRef.current.focus()
    copyFallbackRef.current.select()
    copyFallbackRef.current.setSelectionRange(0, copyFallbackRef.current.value.length)
  }, [copyFallbackText])

  return (
    <div className="material-recommendations-page">
      <section className="material-recommendations-hero">
        <div className="material-recommendations-hero__headline">
          <h1 className="material-recommendations-hero__title">今日素材待办</h1>
          <p className="material-recommendations-hero__desc">
            默认只回答今天处理哪条素材；完整指标、规则和复核依据进入诊断页查看。
          </p>
        </div>
        <div className="material-recommendations-task-focus" aria-label="今日任务重点">
          <strong>{priorityTaskText}</strong>
          <div className="material-recommendations-hero__summary">
            <span>待办 {counts.all} 条</span>
            <span>停投 {counts.stop} 条</span>
            <span>上线 {counts.retry} 条</span>
            {counts.review > 0 ? <span>需复核 {counts.review} 条</span> : null}
            <span>判定 {filters.judgmentDate}</span>
            <span>{historyLabel}</span>
          </div>
        </div>
      </section>

      <MaterialRecommendationFilters
        filters={filters}
        filterOptions={filterOptions}
        onFilterChange={handleFilterChange}
        onReload={reload}
      />

      {loading ? (
        <section className="material-recommendations-panel">
          <div className="material-recommendations-state">素材待办加载中...</div>
        </section>
      ) : errorMessage ? (
        <section className="material-recommendations-panel">
          <div className="material-recommendations-state">{errorMessage}</div>
        </section>
      ) : (
        <>
          <section className="material-recommendations-task-tabs" aria-label="待办队列">
            <button
              type="button"
              className={[
                'material-recommendations-task-tab',
                resolvedActionKind === 'stop' ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-pressed={resolvedActionKind === 'stop'}
              onClick={() => {
                setCurrentPage(1)
                setActiveActionKind('stop')
              }}
              disabled={counts.stop === 0}
            >
              <span>需要停投</span>
              <strong>{counts.stop}</strong>
            </button>
            <button
              type="button"
              className={[
                'material-recommendations-task-tab',
                resolvedActionKind === 'retry' ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-pressed={resolvedActionKind === 'retry'}
              onClick={() => {
                setCurrentPage(1)
                setActiveActionKind('retry')
              }}
              disabled={counts.retry === 0}
            >
              <span>建议上线</span>
              <strong>{counts.retry}</strong>
            </button>
          </section>

          <section className="material-recommendations-control-bar">
            <div className="material-recommendations-segments" aria-label="待办筛选">
              <button
                type="button"
                className={[
                  'material-recommendations-segment',
                  !reviewFilterActive ? 'is-active' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={!reviewFilterActive}
                onClick={() => {
                  setCurrentPage(1)
                  setShowReviewOnly(false)
                }}
              >
                全部待办
                <span>{activeFilterCounts.all}</span>
              </button>
              <button
                type="button"
                className={[
                  'material-recommendations-segment',
                  reviewFilterActive ? 'is-active' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={reviewFilterActive}
                onClick={() => {
                  setCurrentPage(1)
                  setShowReviewOnly(true)
                }}
                disabled={activeFilterCounts.review === 0}
              >
                仅看需复核
                <span>{activeFilterCounts.review}</span>
              </button>
            </div>
            <div className="material-recommendations-control-bar__actions">
              <span className="material-recommendations-copy-notice" aria-live="polite">
                {copyNotice}
              </span>
              <button
                type="button"
                className="material-recommendations-secondary-button"
                onClick={copyVisibleEntries}
                disabled={handledActiveEntries.length === 0}
              >
                {handledActiveEntries.length > 0
                  ? `复制已标记素材名（${getMarkedMaterialNames(handledActiveEntries).length}）`
                  : '复制已标记素材名'}
              </button>
            </div>
          </section>

          {copyFallbackText ? (
            <section className="material-recommendations-copy-fallback material-recommendations-panel">
              <div className="material-recommendations-copy-fallback__header">
                <div>
                  <strong>素材名列表</strong>
                  <p>浏览器没有直接写入剪贴板，下面是当前已标记素材名，一行一个。</p>
                </div>
                <button
                  type="button"
                  className="material-recommendations-secondary-button"
                  onClick={() => setCopyFallbackText('')}
                >
                  收起
                </button>
              </div>
              <textarea
                ref={copyFallbackRef}
                className="material-recommendations-copy-fallback__textarea"
                value={copyFallbackText}
                readOnly
                spellCheck={false}
                aria-label="可复制文本"
              />
            </section>
          ) : null}

          <MaterialRecommendationSection
            groups={[activeGroup]}
            judgmentDate={filters.judgmentDate}
            handledKeys={handledKeys}
            onOpenEntry={openEntry}
            onMarkEntry={markEntry}
            onCopyEntry={copyEntry}
          />

          {activeEntries.length > MATERIAL_RECOMMENDATIONS_PAGE_SIZE ? (
            <section className="material-recommendations-pagination material-recommendations-panel">
              <div className="material-recommendations-pagination__summary">
                <strong>
                  第 {resolvedCurrentPage} / {pageCount} 页
                </strong>
                <span>
                  当前显示 {pageStart}-{pageEnd} / 共 {activeEntries.length} 条
                </span>
              </div>
              <div className="material-recommendations-pagination__actions">
                <button
                  type="button"
                  className="material-recommendations-secondary-button"
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={resolvedCurrentPage <= 1}
                >
                  上一页
                </button>
                <button
                  type="button"
                  className="material-recommendations-secondary-button"
                  onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
                  disabled={resolvedCurrentPage >= pageCount}
                >
                  下一页
                </button>
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}

export default MaterialRecommendationsPage
