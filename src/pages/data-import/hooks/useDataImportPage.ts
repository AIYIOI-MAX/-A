import { useEffect, useMemo, useState } from 'react'
import {
  DATA_IMPORT_CONFIRM_TEXT,
  DATA_IMPORT_LAST_JOB_ID_STORAGE_KEY,
  DATA_IMPORT_POLL_INTERVAL_MS,
  DATA_IMPORT_SOURCES,
} from '../constants'
import {
  createDataImportJob,
  fetchDataImportJob,
} from '../services/api'
import type {
  DataImportFileKey,
  DataImportJob,
  DataImportMode,
} from '../types'

type SelectedFileMap = Partial<Record<DataImportFileKey, File>>

function isJobActive(job: DataImportJob | null) {
  return job !== null && ['pending', 'importing', 'etl_running'].includes(job.status)
}

function buildReplaceMissingLabels(files: SelectedFileMap) {
  return DATA_IMPORT_SOURCES
    .filter((item) => !files[item.fileKey])
    .map((item) => item.label)
}

export function useDataImportPage() {
  const [importMode, setImportModeState] = useState<DataImportMode>('append')
  const [selectedFiles, setSelectedFiles] = useState<SelectedFileMap>({})
  const [currentJob, setCurrentJob] = useState<DataImportJob | null>(null)
  const [loadingJob, setLoadingJob] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [pollNonce, setPollNonce] = useState(0)
  const [replaceConfirmationOpen, setReplaceConfirmationOpen] = useState(false)
  const [replaceConfirmationValue, setReplaceConfirmationValue] = useState('')

  useEffect(() => {
    const lastJobId = window.localStorage.getItem(DATA_IMPORT_LAST_JOB_ID_STORAGE_KEY)
    if (!lastJobId) {
      return
    }

    let active = true
    setLoadingJob(true)
    fetchDataImportJob(lastJobId)
      .then((job) => {
        if (!active) {
          return
        }
        setCurrentJob(job)
      })
      .catch(() => {
        if (!active) {
          return
        }
        window.localStorage.removeItem(DATA_IMPORT_LAST_JOB_ID_STORAGE_KEY)
      })
      .finally(() => {
        if (active) {
          setLoadingJob(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!currentJob || !isJobActive(currentJob)) {
      return undefined
    }

    const timer = window.setTimeout(async () => {
      try {
        const nextJob = await fetchDataImportJob(currentJob.jobId)
        setCurrentJob(nextJob)
        if (!isJobActive(nextJob)) {
          setSubmitting(false)
        }
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : '\u5bfc\u5165\u4efb\u52a1\u72b6\u6001\u5237\u65b0\u5931\u8d25\u3002',
        )
      } finally {
        setPollNonce((value) => value + 1)
      }
    }, DATA_IMPORT_POLL_INTERVAL_MS)

    return () => {
      window.clearTimeout(timer)
    }
  }, [currentJob, pollNonce])

  const selectedFileEntries = useMemo(
    () => DATA_IMPORT_SOURCES.map((source) => ({
      ...source,
      file: selectedFiles[source.fileKey] ?? null,
    })),
    [selectedFiles],
  )

  const selectedFileCount = useMemo(
    () => Object.values(selectedFiles).filter(Boolean).length,
    [selectedFiles],
  )

  const replaceMissingLabels = useMemo(
    () => buildReplaceMissingLabels(selectedFiles),
    [selectedFiles],
  )

  const canSubmit = useMemo(() => {
    if (submitting || isJobActive(currentJob)) {
      return false
    }

    if (importMode === 'replace') {
      return replaceMissingLabels.length === 0
    }

    return selectedFileCount > 0
  }, [
    currentJob,
    importMode,
    replaceMissingLabels.length,
    selectedFileCount,
    submitting,
  ])

  const submitHint = useMemo(() => {
    if (importMode === 'replace') {
      if (replaceMissingLabels.length === 0) {
        return '\u5168\u91cf\u8986\u76d6\u5c06\u91cd\u5efa\u56db\u5f20 ODS \u539f\u8868\uff0c\u5e76\u91cd\u8dd1\u5168\u94fe\u8def ETL\u3002'
      }

      return `\u5168\u91cf\u8986\u76d6\u8fd8\u7f3a\uff1a${replaceMissingLabels.join('\u3001')}`
    }

    if (selectedFileCount === 0) {
      return '\u8ffd\u52a0\u5bfc\u5165\u81f3\u5c11\u9700\u8981\u9009\u62e9 1 \u5f20\u539f\u8868\u6587\u4ef6\u3002'
    }

    return '\u6587\u4ef6\u53ef\u4e0d\u5e26 id \u5217\uff0c\u7cfb\u7edf\u4f1a\u81ea\u52a8\u751f\u6210\u7a33\u5b9a id \u5e76\u8df3\u8fc7\u91cd\u590d\u6570\u636e\u3002'
  }, [importMode, replaceMissingLabels, selectedFileCount])

  function setImportMode(nextMode: DataImportMode) {
    setImportModeState(nextMode)
    setErrorMessage(null)
    setReplaceConfirmationOpen(false)
    setReplaceConfirmationValue('')
  }

  function selectFile(fileKey: DataImportFileKey, file: File | null) {
    setSelectedFiles((current) => {
      const next = { ...current }
      if (file) {
        next[fileKey] = file
      } else {
        delete next[fileKey]
      }
      return next
    })
    setErrorMessage(null)
  }

  function requestSubmit() {
    setErrorMessage(null)

    if (importMode === 'replace') {
      if (replaceMissingLabels.length > 0) {
        setErrorMessage(
          `\u5168\u91cf\u8986\u76d6\u5fc5\u987b\u540c\u65f6\u4e0a\u4f20\u56db\u5f20\u539f\u8868\uff0c\u7f3a\u5c11\uff1a${replaceMissingLabels.join('\u3001')}`,
        )
        return
      }

      setReplaceConfirmationValue('')
      setReplaceConfirmationOpen(true)
      return
    }

    if (selectedFileCount <= 0) {
      setErrorMessage('\u8bf7\u5148\u9009\u62e9\u81f3\u5c11 1 \u5f20\u539f\u8868\u6587\u4ef6\u3002')
      return
    }

    void submitJob()
  }

  async function submitJob() {
    setSubmitting(true)
    setErrorMessage(null)

    try {
      const job = await createDataImportJob(importMode, selectedFiles)
      setCurrentJob(job)
      setPollNonce(0)
      window.localStorage.setItem(DATA_IMPORT_LAST_JOB_ID_STORAGE_KEY, job.jobId)
      setSelectedFiles({})
      setReplaceConfirmationOpen(false)
      setReplaceConfirmationValue('')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : '\u5bfc\u5165\u4efb\u52a1\u63d0\u4ea4\u5931\u8d25\u3002',
      )
      setSubmitting(false)
    }
  }

  function closeReplaceConfirmation() {
    setReplaceConfirmationOpen(false)
    setReplaceConfirmationValue('')
  }

  function confirmReplaceSubmission() {
    if (replaceConfirmationValue.trim() !== DATA_IMPORT_CONFIRM_TEXT) {
      setErrorMessage(
        `\u8bf7\u8f93\u5165\u201c${DATA_IMPORT_CONFIRM_TEXT}\u201d\u786e\u8ba4\u5168\u91cf\u8986\u76d6\u3002`,
      )
      return
    }

    void submitJob()
  }

  return {
    importMode,
    selectedFileEntries,
    selectedFileCount,
    currentJob,
    loadingJob,
    submitting,
    canSubmit,
    submitHint,
    errorMessage,
    replaceMissingLabels,
    replaceConfirmationOpen,
    replaceConfirmationValue,
    setImportMode,
    selectFile,
    requestSubmit,
    closeReplaceConfirmation,
    confirmReplaceSubmission,
    setReplaceConfirmationValue,
  }
}
