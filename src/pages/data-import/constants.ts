import type { DataImportSourceOption } from './types'

export const DATA_IMPORT_CONFIRM_TEXT = '\u5168\u91cf\u8986\u76d6'

export const DATA_IMPORT_POLL_INTERVAL_MS = 2000

export const DATA_IMPORT_LAST_JOB_ID_STORAGE_KEY = 'dy.data-import.last-job-id'

export const DATA_IMPORT_SOURCES: DataImportSourceOption[] = [
  {
    fileKey: 'adsDeliveryFile',
    label: '\u6295\u653e\u539f\u8868',
    sourceTable: 'ods_ads_delivery',
    description: '\u6295\u653e\u6d88\u8017\u3001\u66dd\u5149\u3001\u70b9\u51fb\u4e0e\u7d20\u6750\u7ef4\u5ea6\u539f\u59cb\u6570\u636e',
  },
  {
    fileKey: 'leadsFile',
    label: '\u7ebf\u7d22\u539f\u8868',
    sourceTable: 'ods_leads',
    description: '\u7559\u8d44\u3001\u8054\u7cfb\u65b9\u5f0f\u3001\u5e7f\u544a\u548c\u7d20\u6750\u6765\u6e90\u539f\u59cb\u6570\u636e',
  },
  {
    fileKey: 'profilesFile',
    label: '\u5efa\u6863\u539f\u8868',
    sourceTable: 'ods_profiles',
    description: '\u5ba2\u6237\u5efa\u6863\u3001\u6e20\u9053\u3001\u5f00\u53d1\u4eba\u548c\u7d20\u6750\u6765\u6e90\u539f\u59cb\u6570\u636e',
  },
  {
    fileKey: 'visitsFile',
    label: '\u5230\u9662\u539f\u8868',
    sourceTable: 'ods_visits',
    description: '\u5230\u9662\u3001\u6210\u4ea4\u3001\u521b\u610f\u548c\u8ba1\u5212\u5f52\u56e0\u539f\u59cb\u6570\u636e',
  },
] as const
