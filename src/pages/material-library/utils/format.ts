export function formatMaterialLibraryDate(value: string | null | undefined) {
  if (!value) {
    return '--'
  }

  return value.slice(0, 10)
}

export function formatMaterialLibraryCount(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '--'
  }

  return new Intl.NumberFormat('zh-CN').format(value)
}
