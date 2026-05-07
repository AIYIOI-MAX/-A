import type { KpiTargetItem } from '../types'

export function matchesKpiScope(
  item: Pick<KpiTargetItem, 'selectedType' | 'selectedModule'>,
  selectedType: string,
  selectedModule: string,
) {
  return item.selectedType === selectedType && item.selectedModule === selectedModule
}
