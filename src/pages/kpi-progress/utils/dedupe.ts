interface ScopedMetricRecord {
  id: number
  metricKey: string
  selectedType: string
  selectedModule: string
  updatedAt: string | null
}

function getScopeScore(
  item: Pick<ScopedMetricRecord, 'selectedType' | 'selectedModule'>,
  selectedType: string,
  selectedModule: string,
) {
  let score = 0

  if (item.selectedType === selectedType) {
    score += 2
  }
  if (item.selectedModule === selectedModule) {
    score += 2
  }

  return score
}

function getUpdatedAtScore(updatedAt: string | null) {
  if (!updatedAt) {
    return Number.MIN_SAFE_INTEGER
  }

  const timestamp = Date.parse(updatedAt)
  return Number.isNaN(timestamp) ? Number.MIN_SAFE_INTEGER : timestamp
}

function shouldReplaceCurrent<T extends ScopedMetricRecord>(
  current: T,
  candidate: T,
  selectedType: string,
  selectedModule: string,
) {
  const currentScopeScore = getScopeScore(current, selectedType, selectedModule)
  const candidateScopeScore = getScopeScore(candidate, selectedType, selectedModule)
  if (candidateScopeScore !== currentScopeScore) {
    return candidateScopeScore > currentScopeScore
  }

  const currentUpdatedAtScore = getUpdatedAtScore(current.updatedAt)
  const candidateUpdatedAtScore = getUpdatedAtScore(candidate.updatedAt)
  if (candidateUpdatedAtScore !== currentUpdatedAtScore) {
    return candidateUpdatedAtScore > currentUpdatedAtScore
  }

  return candidate.id > current.id
}

export function dedupeScopedMetricItems<T extends ScopedMetricRecord>(
  items: T[],
  selectedType: string,
  selectedModule: string,
) {
  const deduped = new Map<string, T>()

  for (const item of items) {
    const current = deduped.get(item.metricKey)
    if (!current || shouldReplaceCurrent(current, item, selectedType, selectedModule)) {
      deduped.set(item.metricKey, item)
    }
  }

  return Array.from(deduped.values())
}
