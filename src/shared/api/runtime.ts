const CONFIGURED_API_BASE_URL =
  import.meta.env.VITE_OVERVIEW_API_BASE_URL
  ?? import.meta.env.VITE_DASHBOARD_API_BASE_URL
  ?? ''

const DEV_ADMIN_API_KEY = import.meta.env.DEV
  ? String(import.meta.env.VITE_DASHBOARD_ADMIN_API_KEY ?? '').trim()
  : ''

export const DASHBOARD_ADMIN_API_KEY_STORAGE_KEY = 'dashboard.adminApiKey'

function resolveApiOrigin() {
  const configuredBaseUrl = CONFIGURED_API_BASE_URL.trim()
  if (configuredBaseUrl) {
    return configuredBaseUrl
  }

  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin
  }

  return 'http://127.0.0.1:8000'
}

function readStoredAdminApiKey() {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const localKey = window.localStorage.getItem(DASHBOARD_ADMIN_API_KEY_STORAGE_KEY)?.trim()
    if (localKey) {
      return localKey
    }

    const sessionKey = window.sessionStorage.getItem(DASHBOARD_ADMIN_API_KEY_STORAGE_KEY)?.trim()
    if (sessionKey) {
      return sessionKey
    }
  } catch {
    return null
  }

  return null
}

function readAdminApiKey() {
  const storedAdminApiKey = readStoredAdminApiKey()
  if (storedAdminApiKey) {
    return storedAdminApiKey
  }

  return DEV_ADMIN_API_KEY || null
}

export function buildApiUrl(path: string, params?: Record<string, string | undefined>) {
  const url = new URL(path, resolveApiOrigin())

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value) {
      url.searchParams.set(key, value)
    }
  })

  return url.toString()
}

export function applyApiRequestDefaults(
  init: RequestInit | undefined,
  options: {
    admin?: boolean
    json?: boolean
  } = {},
): RequestInit {
  const headers = new Headers(init?.headers)
  if (options.json && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (options.admin) {
    const adminApiKey = readAdminApiKey()
    if (adminApiKey && !headers.has('X-Dashboard-Admin-Key')) {
      headers.set('X-Dashboard-Admin-Key', adminApiKey)
    }
  }

  return {
    ...init,
    headers,
  }
}
