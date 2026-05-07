export type DataImportMode = 'append' | 'replace'

export type DataImportFileKey =
  | 'adsDeliveryFile'
  | 'leadsFile'
  | 'profilesFile'
  | 'visitsFile'

export type DataImportJobStatus =
  | 'pending'
  | 'importing'
  | 'etl_running'
  | 'success'
  | 'failed'

export interface DataImportSourceOption {
  fileKey: DataImportFileKey
  label: string
  sourceTable: string
  description: string
}

export interface DataImportJobFile {
  fileKey: DataImportFileKey
  sourceLabel: string
  sourceTable: string
  originalName: string
  status: string
  rowCount: number
  insertedRowCount: number
  skippedRowCount: number
  deletedRowCount: number
  message: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface DataImportJobSummary {
  rowCount: number
  insertedRowCount: number
  skippedRowCount: number
  deletedRowCount: number
}

export interface DataImportJob {
  jobId: string
  importMode: DataImportMode
  status: DataImportJobStatus
  etlStep: string | null
  etlMessage: string | null
  errorCode: string | null
  errorMessage: string | null
  requestedFileCount: number
  createdAt: string | null
  startedAt: string | null
  finishedAt: string | null
  files: DataImportJobFile[]
  summary: DataImportJobSummary
}
