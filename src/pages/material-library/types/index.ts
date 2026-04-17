export type MaintenanceStatusValue = 'all' | 'maintained' | 'unmaintained'

export interface MaterialLibraryOption {
  value: string
  label: string
}

export interface MaterialLibraryItem {
  canonicalMaterialName: string
  primaryMaterialName: string
  materialIdCount: number
  typeName: string
  moduleName: string
  typeNames: string[]
  moduleNames: string[]
  firstOnlineDate: string | null
  lastOnlineDate: string | null
  editorName: string
  copywriterName: string
  manualType: string
  remark: string
  updatedAt: string | null
  maintenanceStatus: MaintenanceStatusValue
}

export interface MaterialLibraryPagination {
  page: number
  pageSize: number
  total: number
  pageCount: number
}

export interface MaterialLibraryFilterOptions {
  typeOptions: MaterialLibraryOption[]
  moduleOptions: MaterialLibraryOption[]
  maintenanceStatusOptions: MaterialLibraryOption[]
}

export interface MaterialLibraryResponse {
  items: MaterialLibraryItem[]
  pagination: MaterialLibraryPagination
  filterOptions: MaterialLibraryFilterOptions
}

export interface MaterialLibraryFilters {
  keyword: string
  selectedType: string
  selectedModule: string
  maintenanceStatus: MaintenanceStatusValue
  page: number
  pageSize: number
}

export interface MaterialClassificationPayload {
  canonicalMaterialName: string
  primaryMaterialName: string
  editorName: string
  copywriterName: string
  manualType: string
  remark: string
}
