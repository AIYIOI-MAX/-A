import type { MaterialLibraryFilters, MaterialLibraryOption } from '../types'

export const MATERIAL_LIBRARY_ALL_VALUE = 'all'

export const MATERIAL_LIBRARY_PAGE_SIZE_OPTIONS = [10, 20, 50]

export const DEFAULT_MATERIAL_LIBRARY_FILTERS: MaterialLibraryFilters = {
  keyword: '',
  selectedType: MATERIAL_LIBRARY_ALL_VALUE,
  selectedModule: MATERIAL_LIBRARY_ALL_VALUE,
  maintenanceStatus: 'all',
  page: 1,
  pageSize: 20,
}

export const DEFAULT_MAINTENANCE_STATUS_OPTIONS: MaterialLibraryOption[] = [
  { value: 'all', label: '全部' },
  { value: 'maintained', label: '已维护' },
  { value: 'unmaintained', label: '未维护' },
]
