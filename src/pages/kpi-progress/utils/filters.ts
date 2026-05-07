import type { KpiProgressFilters } from '../types'

export function applyKpiFilterChange<Key extends keyof KpiProgressFilters>(
  filters: KpiProgressFilters,
  key: Key,
  value: KpiProgressFilters[Key],
): KpiProgressFilters {
  if (key === 'selectedType') {
    return {
      ...filters,
      selectedType: value as string,
      selectedModule: 'all',
    }
  }

  return {
    ...filters,
    [key]: value,
  }
}
