import type {
  DataImportFileKey,
  DataImportJob,
  DataImportMode,
} from '../types'
import { applyApiRequestDefaults, buildApiUrl } from '../../../shared/api/runtime'

interface ApiEnvelope<T> {
  code: number
  message: string
  data: T | null
  errorCode?: string
  details?: Record<string, unknown> | null
}

function buildUrl(path: string) {
  return buildApiUrl(path)
}

async function requestApi<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init)
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null

  if (!response.ok || !payload || payload.code !== 0 || payload.data === null) {
    throw new Error(payload?.message || `request failed: ${response.status}`)
  }

  return payload.data
}

async function readFileAsBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()

    reader.onerror = () => {
      reject(new Error('\u8bfb\u53d6\u4e0a\u4f20\u6587\u4ef6\u5931\u8d25\u3002'))
    }

    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('\u8bfb\u53d6\u4e0a\u4f20\u6587\u4ef6\u5931\u8d25\u3002'))
        return
      }

      const commaIndex = reader.result.indexOf(',')
      resolve(commaIndex >= 0 ? reader.result.slice(commaIndex + 1) : reader.result)
    }

    reader.readAsDataURL(file)
  })
}

export async function createDataImportJob(
  importMode: DataImportMode,
  files: Partial<Record<DataImportFileKey, File>>,
) {
  const filePayload = await Promise.all(
    Object.entries(files).map(async ([fileKey, file]) => {
      if (!file) {
        return null
      }

      return {
        fileKey,
        originalName: file.name,
        contentBase64: await readFileAsBase64(file),
      }
    }),
  )

  return requestApi<DataImportJob>(buildUrl('/api/data-import/jobs'), {
    ...applyApiRequestDefaults(
      {
        method: 'POST',
        body: JSON.stringify({
          importMode,
          files: filePayload.filter(Boolean),
        }),
      },
      { admin: true, json: true },
    ),
  })
}

export async function fetchDataImportJob(jobId: string) {
  return requestApi<DataImportJob>(
    buildUrl(`/api/data-import/jobs/${jobId}`),
    applyApiRequestDefaults(undefined, { admin: true }),
  )
}
