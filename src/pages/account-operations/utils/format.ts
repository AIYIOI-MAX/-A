export function formatAccountOperationsNumber(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return new Intl.NumberFormat('zh-CN').format(value)
}

export function formatAccountOperationsCurrency(
  value: number | null | undefined,
  fractionDigits = 0,
) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
  }).format(value)
}

export function formatAccountOperationsPercent(
  value: number | null | undefined,
  fractionDigits = 1,
) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return `${(value * 100).toFixed(fractionDigits)}%`
}

export function formatAccountOperationsDate(value: string | null | undefined) {
  if (!value) {
    return '--'
  }

  const [year, month, day] = value.split('-')
  if (!year || !month || !day) {
    return value
  }

  return `${year}.${month}.${day}`
}

export function formatAccountOperationsDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
) {
  if (!startDate || !endDate) {
    return '--'
  }

  return `${formatAccountOperationsDate(startDate)} - ${formatAccountOperationsDate(endDate)}`
}

export function formatAccountOperationsAge(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return `${value} 天`
}

export function formatAccountOperationsSignedPercent(
  value: number | null | undefined,
  fractionDigits = 1,
) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  if (value === 0) {
    return `0.${'0'.repeat(fractionDigits)}%`
  }

  const sign = value > 0 ? '+' : '-'
  return `${sign}${Math.abs(value * 100).toFixed(fractionDigits)}%`
}
