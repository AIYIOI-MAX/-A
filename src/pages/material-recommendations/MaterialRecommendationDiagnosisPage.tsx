import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import MaterialRecommendationDetailDrawer from './components/MaterialRecommendationDetailDrawer'
import {
  buildDefaultRecommendationFilters,
  getRecommendationHistoryLabel,
  normalizeRecommendationFilters,
} from './constants'
import { useMaterialRecommendationsPage } from './hooks/useMaterialRecommendationsPage'
import type { MaterialRecommendationsFilters } from './types'
import {
  buildRecommendationEntries,
  decodeRecommendationEntryRouteId,
  getRecommendationDetailPath,
  getRecommendationEntryKey,
  getTaskGroupLabel,
  type MaterialRecommendationQueueEntry,
  type RecommendationEvidenceTab,
} from './viewModel'
import { writeClipboard } from './utils/clipboard'
import './styles/material-recommendations.css'
import './styles/material-recommendations-detail-panel.css'

function buildFiltersFromSearchParams(searchParams: URLSearchParams): MaterialRecommendationsFilters {
  const defaults = buildDefaultRecommendationFilters()

  return normalizeRecommendationFilters({
    startDate: searchParams.get('startDate') || defaults.startDate,
    endDate: searchParams.get('endDate') || defaults.endDate,
    judgmentDate: searchParams.get('judgmentDate') || defaults.judgmentDate,
    selectedType: searchParams.get('selectedType') || defaults.selectedType,
    selectedModule: searchParams.get('selectedModule') || defaults.selectedModule,
  })
}

function MaterialRecommendationDiagnosisPage() {
  const { entryId } = useParams()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [copyNotice, setCopyNotice] = useState('')
  const [activeEvidenceTab, setActiveEvidenceTab] = useState<RecommendationEvidenceTab>('reason')
  const initialFilters = useMemo(() => buildFiltersFromSearchParams(searchParams), [searchParams])
  const { filters, data, loading, errorMessage } = useMaterialRecommendationsPage(initialFilters)
  const queueEntries = useMemo<MaterialRecommendationQueueEntry[]>(
    () => buildRecommendationEntries(data),
    [data],
  )
  const decodedEntryId = decodeRecommendationEntryRouteId(entryId)
  const selectedIndex = queueEntries.findIndex(
    (entry) => getRecommendationEntryKey(entry) === decodedEntryId,
  )
  const selectedEntry = selectedIndex >= 0 ? queueEntries[selectedIndex] : null
  const historyLabel = getRecommendationHistoryLabel(filters.judgmentDate)

  function goBack() {
    if (
      (location.state as { fromMaterialRecommendationsList?: boolean } | null)
        ?.fromMaterialRecommendationsList
    ) {
      navigate(-1)
      return
    }

    navigate('/material-recommendations')
  }

  function navigateAdjacentEntry(offset: -1 | 1) {
    if (queueEntries.length <= 1 || selectedIndex < 0) {
      return
    }

    const nextIndex = (selectedIndex + offset + queueEntries.length) % queueEntries.length
    navigate(getRecommendationDetailPath(queueEntries[nextIndex], filters), {
      replace: true,
      state: location.state,
    })
  }

  async function copyEntry(entry: MaterialRecommendationQueueEntry) {
    try {
      await writeClipboard(entry.copyText)
      setCopyNotice('已复制诊断摘要')
    } catch {
      setCopyNotice('复制失败，请手动选择文本复制')
    }
  }

  useEffect(() => {
    if (!copyNotice) {
      return undefined
    }

    const timer = window.setTimeout(() => {
      setCopyNotice('')
    }, 2800)

    return () => window.clearTimeout(timer)
  }, [copyNotice])

  return (
    <div className="material-recommendations-page material-recommendations-page--diagnosis">
      <section className="material-recommendations-hero material-recommendations-hero--diagnosis">
        <div className="material-recommendations-hero__headline">
          <button
            type="button"
            className="material-recommendations-secondary-button material-recommendations-back-button"
            onClick={goBack}
          >
            返回今日待办
          </button>
          <h1 className="material-recommendations-hero__title">素材诊断</h1>
          <p className="material-recommendations-hero__desc">
            先看当前判断，再看证据和档案。
          </p>
        </div>
        <div className="material-recommendations-hero__summary">
          {selectedEntry ? <span>{selectedEntry.needsReview ? '先复核' : getTaskGroupLabel(selectedEntry.actionKind)}</span> : null}
          <span>{historyLabel}</span>
          {copyNotice ? <span>{copyNotice}</span> : null}
        </div>
      </section>

      {loading ? (
        <section className="material-recommendations-panel">
          <div className="material-recommendations-state">素材诊断加载中...</div>
        </section>
      ) : errorMessage ? (
        <section className="material-recommendations-panel">
          <div className="material-recommendations-state">{errorMessage}</div>
        </section>
      ) : selectedEntry ? (
        <MaterialRecommendationDetailDrawer
          entry={selectedEntry}
          index={selectedIndex}
          total={queueEntries.length}
          scopeLabel={historyLabel}
          onCopyEntry={copyEntry}
          onNext={() => navigateAdjacentEntry(1)}
          onPrevious={() => navigateAdjacentEntry(-1)}
          activeTab={activeEvidenceTab}
          onActiveTabChange={setActiveEvidenceTab}
          variant="page"
        />
      ) : (
        <section className="material-recommendations-panel">
          <div className="material-recommendations-state">
            未找到这条素材诊断。可能筛选条件或素材口径已经变化。
          </div>
        </section>
      )}
    </div>
  )
}

export default MaterialRecommendationDiagnosisPage
