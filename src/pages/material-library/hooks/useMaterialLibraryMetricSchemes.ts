import { useOverviewMetricSchemes } from '../../overview/hooks/useOverviewMetricSchemes'
import { MATERIAL_LIBRARY_METRIC_SCHEME_STORAGE_CONFIG } from '../constants'

export function useMaterialLibraryMetricSchemes() {
  return useOverviewMetricSchemes(MATERIAL_LIBRARY_METRIC_SCHEME_STORAGE_CONFIG)
}
