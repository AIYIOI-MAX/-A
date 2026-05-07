import { useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_MATERIAL_LIBRARY_FILTERS,
  MATERIAL_LIBRARY_ALL_VALUE,
} from '../constants'
import { fetchMaterialLibraryMaterials } from '../services/api'
import type {
  MaterialLibraryFilterOptions,
  MaterialLibraryFilters,
  MaterialLibraryMetricSnapshot,
  MaterialLibraryMonthMetrics,
  MaterialLibraryModuleNode,
  MaterialLibraryOption,
  MaterialLibraryResponse,
  MaterialLibraryTypeDrawerTarget,
  MaterialLibraryTypeNode,
  MaterialLibraryVideoNode,
} from '../types'
import { useMaterialLibraryMetricSchemes } from './useMaterialLibraryMetricSchemes'

const MATERIAL_LIBRARY_CATEGORY_OPTIONS: MaterialLibraryOption[] = [
  { value: MATERIAL_LIBRARY_ALL_VALUE, label: '全部' },
  { value: 'doctor', label: '医生号' },
  { value: 'uncategorized', label: '未分类' },
  { value: 'local', label: '本地推' },
]

const COMMON_CHINESE_SURNAMES = new Set([
  '赵', '钱', '孙', '李', '周', '吴', '郑', '王', '冯', '陈', '褚', '卫', '蒋', '沈', '韩',
  '杨', '朱', '秦', '尤', '许', '何', '吕', '施', '张', '孔', '曹', '严', '华', '金', '魏',
  '陶', '姜', '戚', '谢', '邹', '喻', '柏', '水', '窦', '章', '云', '苏', '潘', '葛', '奚',
  '范', '彭', '郎', '鲁', '韦', '昌', '马', '苗', '凤', '花', '方', '俞', '任', '袁', '柳',
  '酆', '鲍', '史', '唐', '费', '廉', '岑', '薛', '雷', '贺', '倪', '汤', '滕', '殷', '罗',
  '毕', '郝', '邬', '安', '常', '乐', '于', '时', '傅', '皮', '卞', '齐', '康', '伍', '余',
  '元', '卜', '顾', '孟', '平', '黄', '和', '穆', '萧', '尹', '姚', '邵', '湛', '汪', '祁',
  '毛', '禹', '狄', '米', '贝', '明', '臧', '计', '伏', '成', '戴', '谈', '宋', '茅', '庞',
  '熊', '纪', '舒', '屈', '项', '祝', '董', '梁', '杜', '阮', '蓝', '闵', '席', '季', '麻',
  '强', '贾', '路', '娄', '危', '江', '童', '颜', '郭', '梅', '盛', '林', '刁', '钟', '徐',
  '邱', '骆', '高', '夏', '蔡', '田', '樊', '胡', '凌', '霍', '虞', '万', '支', '柯', '昝',
  '管', '卢', '莫', '经', '房', '裘', '缪', '干', '解', '应', '宗', '丁', '宣', '贲', '邓',
  '郁', '单', '杭', '洪', '包', '诸', '左', '石', '崔', '吉', '钮', '龚', '程', '嵇', '邢',
  '滑', '裴', '陆', '荣', '翁', '荀', '羊', '於', '惠', '甄', '曲', '家', '封', '芮', '羿',
  '储', '靳', '汲', '邴', '糜', '松', '井', '段', '富', '巫', '乌', '焦', '巴', '弓', '牧',
  '隗', '山', '谷', '车', '侯', '宓', '蓬', '全', '郗', '班', '仰', '秋', '仲', '伊', '宫',
  '宁', '仇', '栾', '暴', '甘', '钭', '厉', '戎', '祖', '武', '符', '刘', '景', '詹', '束',
  '龙', '叶', '幸', '司', '韶', '郜', '黎', '蓟', '薄', '印', '宿', '白', '怀', '蒲', '邰',
  '从', '鄂', '索', '咸', '籍', '赖', '卓', '蔺', '屠', '蒙', '池', '乔', '阴', '郁', '胥',
  '能', '苍', '双', '闻', '莘', '党', '翟', '谭', '贡', '劳', '逄', '姬', '申', '扶', '堵',
  '冉', '宰', '郦', '雍', '郤', '璩', '桑', '桂', '濮', '牛', '寿', '通', '边', '扈', '燕',
  '冀', '郏', '浦', '尚', '农', '温', '别', '庄', '晏', '柴', '瞿', '阎', '充', '慕', '连',
  '茹', '习', '宦', '艾', '鱼', '容', '向', '古', '易', '慎', '戈', '廖', '庾', '终', '暨',
  '居', '衡', '步', '都', '耿', '满', '弘', '匡', '国', '文', '寇', '广', '禄', '阙', '东',
  '欧阳', '太史', '端木', '上官', '司马', '东方', '独孤', '南宫', '万俟', '闻人', '夏侯',
  '诸葛', '尉迟', '公羊', '赫连', '澹台', '皇甫', '宗政', '濮阳', '公冶', '太叔', '申屠',
  '公孙', '慕容', '仲孙', '钟离', '长孙', '宇文', '司徒', '鲜于',
])

void COMMON_CHINESE_SURNAMES

function findTypeDrawerTarget(
  modules: MaterialLibraryModuleNode[],
  targetKey: string | null,
): MaterialLibraryTypeDrawerTarget | null {
  if (!targetKey) {
    return null
  }

  for (const moduleNode of modules) {
    const typeNode = moduleNode.types.find((item) => item.key === targetKey)
    if (typeNode) {
      return {
        moduleName: moduleNode.moduleName,
        typeNode,
      }
    }
  }

  return null
}

function sameSetContent(current: Set<string>, next: Set<string>) {
  if (current.size !== next.size) {
    return false
  }

  for (const value of current) {
    if (!next.has(value)) {
      return false
    }
  }

  return true
}

function resolveModuleCategory(moduleNode: MaterialLibraryModuleNode) {
  const normalizedModuleName = moduleNode.moduleName.trim()
  if (!normalizedModuleName || normalizedModuleName === '未分模块') {
    return 'uncategorized'
  }

  let doctorCount = 0
  let localCount = 0

  moduleNode.types.forEach((typeNode) => {
    typeNode.videos.forEach((video) => {
      const rawTypeName = video.rawTypeName || ''
      if (rawTypeName.includes('医生号')) {
        doctorCount += 1
      }
      if (rawTypeName.includes('本地推')) {
        localCount += 1
      }
    })
  })

  if (doctorCount === 0 && localCount === 0) {
    return 'uncategorized'
  }

  if (doctorCount >= localCount) {
    return 'doctor'
  }

  return 'local'
}

function emptySnapshot(): MaterialLibraryMetricSnapshot {
  return {
    spend: null,
    impressions: null,
    messageEntry: null,
    messageOpen: null,
    messageLead: null,
    validLead: null,
    invalidLead: null,
    duplicateLead: null,
    profileCreate: null,
    totalVisit: null,
    totalDeal: null,
    totalRevenue: null,
    threeSecondRate: null,
    completePlayRate: null,
    ctr: null,
    conversionRate: null,
    openRate: null,
    leadRate: null,
    validRate: null,
    costPerEntry: null,
    costPerOpen: null,
    costPerLead: null,
    profileCost: null,
    costPerDeal: null,
    roi: null,
  }
}

function safeNumber(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function divideOrNull(numerator: number, denominator: number) {
  if (!denominator) {
    return null
  }
  return numerator / denominator
}

function aggregateMetricSnapshots(snapshots: MaterialLibraryMetricSnapshot[]) {
  if (snapshots.length === 0) {
    return emptySnapshot()
  }

  const spend = snapshots.reduce((sum, item) => sum + safeNumber(item.spend), 0)
  const impressions = snapshots.reduce((sum, item) => sum + safeNumber(item.impressions), 0)
  const messageEntry = snapshots.reduce((sum, item) => sum + safeNumber(item.messageEntry), 0)
  const messageOpen = snapshots.reduce((sum, item) => sum + safeNumber(item.messageOpen), 0)
  const messageLead = snapshots.reduce((sum, item) => sum + safeNumber(item.messageLead), 0)
  const validLead = snapshots.reduce((sum, item) => sum + safeNumber(item.validLead), 0)
  const invalidLead = snapshots.reduce((sum, item) => sum + safeNumber(item.invalidLead), 0)
  const duplicateLead = snapshots.reduce((sum, item) => sum + safeNumber(item.duplicateLead), 0)
  const profileCreate = snapshots.reduce((sum, item) => sum + safeNumber(item.profileCreate), 0)
  const totalVisit = snapshots.reduce((sum, item) => sum + safeNumber(item.totalVisit), 0)
  const totalDeal = snapshots.reduce((sum, item) => sum + safeNumber(item.totalDeal), 0)
  const totalRevenue = snapshots.reduce((sum, item) => sum + safeNumber(item.totalRevenue), 0)
  const weightedThreeSecond = snapshots.reduce(
    (sum, item) => sum + (safeNumber(item.threeSecondRate) * safeNumber(item.impressions)),
    0,
  )
  const weightedCompletePlay = snapshots.reduce(
    (sum, item) => sum + (safeNumber(item.completePlayRate) * safeNumber(item.impressions)),
    0,
  )
  const weightedCtr = snapshots.reduce(
    (sum, item) => sum + (safeNumber(item.ctr) * safeNumber(item.impressions)),
    0,
  )

  return {
    spend,
    impressions,
    messageEntry,
    messageOpen,
    messageLead,
    validLead,
    invalidLead,
    duplicateLead,
    profileCreate,
    totalVisit,
    totalDeal,
    totalRevenue,
    threeSecondRate: divideOrNull(weightedThreeSecond, impressions),
    completePlayRate: divideOrNull(weightedCompletePlay, impressions),
    ctr: divideOrNull(weightedCtr, impressions),
    conversionRate: divideOrNull(messageLead, messageEntry),
    openRate: divideOrNull(messageOpen, messageEntry),
    leadRate: divideOrNull(messageLead, messageOpen),
    validRate: divideOrNull(validLead, messageLead),
    costPerEntry: divideOrNull(spend, messageEntry),
    costPerOpen: divideOrNull(spend, messageOpen),
    costPerLead: divideOrNull(spend, messageLead),
    profileCost: divideOrNull(spend, profileCreate),
    costPerDeal: divideOrNull(spend, totalDeal),
    roi: divideOrNull(totalRevenue, spend),
  } satisfies MaterialLibraryMetricSnapshot
}

function aggregateMonthlyMetrics(
  videos: MaterialLibraryVideoNode[],
  months: string[],
): MaterialLibraryMonthMetrics[] {
  return months.map((month) => {
    const monthSnapshots = videos
      .map((video) => video.monthlyMetrics.find((item) => item.month === month)?.metrics ?? null)
      .filter((item): item is MaterialLibraryMetricSnapshot => Boolean(item))

    return {
      month,
      metrics: aggregateMetricSnapshots(monthSnapshots),
    }
  })
}

function matchesPublishMonthFilter(
  firstOnlineDate: string | null | undefined,
  publishMonths: string[],
) {
  if (publishMonths.length === 0) {
    return true
  }

  const targetMonth = firstOnlineDate?.slice(0, 7)
  return targetMonth ? publishMonths.includes(targetMonth) : false
}

function rebuildTypeNode(
  typeNode: MaterialLibraryTypeNode,
  publishMonths: string[],
  months: string[],
): MaterialLibraryTypeNode | null {
  const videos = typeNode.videos.filter((video) =>
    matchesPublishMonthFilter(video.firstOnlineDate, publishMonths),
  )

  if (videos.length === 0) {
    return null
  }

  return {
    ...typeNode,
    videoCount: videos.length,
    summary: aggregateMetricSnapshots(videos.map((video) => video.summary)),
    monthlyMetrics: aggregateMonthlyMetrics(videos, months),
    videos,
  }
}

function rebuildModuleNodes(
  modules: MaterialLibraryModuleNode[],
  publishMonths: string[],
  months: string[],
) {
  return modules
    .map((moduleNode) => {
      const types = moduleNode.types
        .map((typeNode) => rebuildTypeNode(typeNode, publishMonths, months))
        .filter((item): item is MaterialLibraryTypeNode => Boolean(item))

      if (types.length === 0) {
        return null
      }

      const videos = types.flatMap((typeNode) => typeNode.videos)

      return {
        ...moduleNode,
        typeCount: types.length,
        videoCount: videos.length,
        unclassifiedVideoCount: types
          .filter((typeNode) => typeNode.isUnclassified)
          .reduce((sum, typeNode) => sum + typeNode.videoCount, 0),
        summary: aggregateMetricSnapshots(videos.map((video) => video.summary)),
        monthlyMetrics: aggregateMonthlyMetrics(videos, months),
        types,
      }
    })
    .filter((item): item is MaterialLibraryModuleNode => Boolean(item))
}

function buildFilterOptions(
  data: MaterialLibraryResponse | null,
  modules: MaterialLibraryModuleNode[],
  selectedModule: string,
  selectedType: string,
): MaterialLibraryFilterOptions {
  const source = data?.filterOptions
  const visibleModuleNames = new Set(modules.map((item) => item.moduleName))
  const visibleTypeNames = new Set(
    modules.flatMap((moduleNode) => moduleNode.types.map((typeNode) => typeNode.typeName)),
  )

  return {
    categoryOptions: MATERIAL_LIBRARY_CATEGORY_OPTIONS,
    moduleOptions: [
      { value: MATERIAL_LIBRARY_ALL_VALUE, label: '全部' },
      ...((source?.moduleOptions ?? []).filter(
        (option) =>
          option.value !== MATERIAL_LIBRARY_ALL_VALUE
          && (visibleModuleNames.has(option.value) || option.value === selectedModule),
      )),
    ],
    typeOptions: [
      { value: MATERIAL_LIBRARY_ALL_VALUE, label: '全部' },
      ...((source?.typeOptions ?? []).filter(
        (option) =>
          option.value !== MATERIAL_LIBRARY_ALL_VALUE
          && (visibleTypeNames.has(option.value) || option.value === selectedType),
      )),
    ],
    contentOptions:
      source?.contentOptions ?? [{ value: MATERIAL_LIBRARY_ALL_VALUE, label: '全部' }],
    editorOptions:
      source?.editorOptions ?? [{ value: MATERIAL_LIBRARY_ALL_VALUE, label: '全部' }],
  }
}

export function useMaterialLibraryPage() {
  const [filters, setFilters] = useState<MaterialLibraryFilters>(
    DEFAULT_MATERIAL_LIBRARY_FILTERS,
  )
  const [data, setData] = useState<MaterialLibraryResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadSeed, setReloadSeed] = useState(0)
  const [expandedModuleKeys, setExpandedModuleKeys] = useState<Set<string>>(new Set())
  const [openedTypeKey, setOpenedTypeKey] = useState<string | null>(null)
  const {
    defaultScheme,
    customSchemes,
    activeSchemeId,
    activeSchemeName,
    activeSchemeSource,
    selectedMetricKeys,
    applyMetricScheme,
    applyTemporaryMetricScheme,
    createMetricScheme,
    overwriteMetricScheme,
    deleteMetricScheme,
  } = useMaterialLibraryMetricSchemes()
  const publishMonthKey = useMemo(
    () => filters.publishMonth.join('|'),
    [filters.publishMonth],
  )
  const requestFilters = useMemo(
    () => ({
      startMonth: filters.startMonth,
      endMonth: filters.endMonth,
      publishMonth: filters.publishMonth,
      selectedModule: filters.selectedModule,
      selectedType: filters.selectedType,
      selectedContent: filters.selectedContent,
      selectedEditor: filters.selectedEditor,
    }),
    [
      filters.endMonth,
      filters.publishMonth,
      filters.selectedContent,
      filters.selectedEditor,
      filters.selectedModule,
      filters.selectedType,
      filters.startMonth,
    ],
  )

  useEffect(() => {
    let active = true
    setLoading(true)
    setErrorMessage(null)

    async function load() {
      try {
        const result = await fetchMaterialLibraryMaterials(requestFilters)
        if (!active) {
          return
        }

        setData(result)
        setFilters((current) => {
          let changed = false
          const next = { ...current }

          if (!current.startMonth && result.window.startMonth) {
            next.startMonth = result.window.startMonth
            changed = true
          }
          if (!current.endMonth && result.window.endMonth) {
            next.endMonth = result.window.endMonth
            changed = true
          }
          if (
            current.publishMonth.length > 0
          ) {
            const validPublishMonths = current.publishMonth.filter((month) =>
              result.window.months.includes(month),
            )
            if (validPublishMonths.length !== current.publishMonth.length) {
              next.publishMonth = validPublishMonths
              changed = true
            }
          }
          if (
            current.selectedModule
            && !result.filterOptions.moduleOptions.some(
              (option) => option.value === current.selectedModule,
            )
          ) {
            next.selectedModule = DEFAULT_MATERIAL_LIBRARY_FILTERS.selectedModule
            changed = true
          }
          if (
            current.selectedType
            && !result.filterOptions.typeOptions.some(
              (option) => option.value === current.selectedType,
            )
          ) {
            next.selectedType = DEFAULT_MATERIAL_LIBRARY_FILTERS.selectedType
            changed = true
          }
          if (
            current.selectedContent
            && !result.filterOptions.contentOptions.some(
              (option) => option.value === current.selectedContent,
            )
          ) {
            next.selectedContent = DEFAULT_MATERIAL_LIBRARY_FILTERS.selectedContent
            changed = true
          }
          if (
            current.selectedEditor
            && !result.filterOptions.editorOptions.some(
              (option) => option.value === current.selectedEditor,
            )
          ) {
            next.selectedEditor = DEFAULT_MATERIAL_LIBRARY_FILTERS.selectedEditor
            changed = true
          }

          return changed ? next : current
        })
      } catch (error) {
        if (!active) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : '素材类型分析数据加载失败，请稍后重试。',
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [publishMonthKey, reloadSeed, requestFilters])

  const modules = useMemo(() => data?.modules ?? [], [data?.modules])
  const publishMonthFilteredModules = useMemo(
    () => rebuildModuleNodes(modules, filters.publishMonth, data?.window.months ?? []),
    [data?.window.months, filters.publishMonth, modules],
  )
  const visibleModules = useMemo(() => {
    if (filters.selectedCategory === MATERIAL_LIBRARY_ALL_VALUE) {
      return publishMonthFilteredModules
    }

    return publishMonthFilteredModules.filter(
      (moduleNode) => resolveModuleCategory(moduleNode) === filters.selectedCategory,
    )
  }, [filters.selectedCategory, publishMonthFilteredModules])
  const filterOptions = useMemo(
    () => buildFilterOptions(data, visibleModules, filters.selectedModule, filters.selectedType),
    [data, filters.selectedModule, filters.selectedType, visibleModules],
  )
  const totalRows = useMemo(
    () => visibleModules.reduce((sum, moduleNode) => sum + moduleNode.videoCount, 0),
    [visibleModules],
  )
  const typeDrawerTarget = useMemo(
    () => findTypeDrawerTarget(visibleModules, openedTypeKey),
    [openedTypeKey, visibleModules],
  )

  useEffect(() => {
    const validModuleKeys = new Set(visibleModules.map((item) => item.key))
    const nextModuleKeys = new Set(
      Array.from(expandedModuleKeys).filter((item) => validModuleKeys.has(item)),
    )

    if (!sameSetContent(expandedModuleKeys, nextModuleKeys)) {
      setExpandedModuleKeys(nextModuleKeys)
    }
  }, [expandedModuleKeys, visibleModules])

  useEffect(() => {
    if (!openedTypeKey) {
      return
    }

    if (!findTypeDrawerTarget(visibleModules, openedTypeKey)) {
      setOpenedTypeKey(null)
    }
  }, [openedTypeKey, visibleModules])

  useEffect(() => {
    if (
      filters.selectedModule !== MATERIAL_LIBRARY_ALL_VALUE
      && !visibleModules.some((moduleNode) => moduleNode.moduleName === filters.selectedModule)
    ) {
      setFilters((current) => ({
        ...current,
        selectedModule: MATERIAL_LIBRARY_ALL_VALUE,
      }))
    }
  }, [filters.selectedModule, visibleModules])

  useEffect(() => {
    if (
      filters.selectedType !== MATERIAL_LIBRARY_ALL_VALUE
      && !visibleModules.some((moduleNode) =>
        moduleNode.types.some((typeNode) => typeNode.typeName === filters.selectedType))
    ) {
      setFilters((current) => ({
        ...current,
        selectedType: MATERIAL_LIBRARY_ALL_VALUE,
      }))
    }
  }, [filters.selectedType, visibleModules])

  function updateFilter<Key extends keyof MaterialLibraryFilters>(
    key: Key,
    value: MaterialLibraryFilters[Key],
  ) {
    setFilters((current) => {
      if (key === 'selectedCategory') {
        return {
          ...current,
          selectedCategory: value as MaterialLibraryFilters['selectedCategory'],
          selectedModule: MATERIAL_LIBRARY_ALL_VALUE,
        }
      }

      return {
        ...current,
        [key]: value,
      }
    })
  }

  function resetFilters() {
    setFilters({
      ...DEFAULT_MATERIAL_LIBRARY_FILTERS,
      startMonth: data?.window.startMonth ?? '',
      endMonth: data?.window.endMonth ?? '',
    })
  }

  function toggleModule(moduleKey: string) {
    setExpandedModuleKeys((current) => {
      const next = new Set(current)
      if (next.has(moduleKey)) {
        next.delete(moduleKey)
      } else {
        next.add(moduleKey)
      }
      return next
    })
  }

  function openTypeModal(typeNodeKey: string) {
    if (!findTypeDrawerTarget(visibleModules, typeNodeKey)) {
      return
    }

    setOpenedTypeKey(typeNodeKey)
  }

  function closeTypeModal() {
    setOpenedTypeKey(null)
  }

  function reload() {
    setReloadSeed((current) => current + 1)
  }

  return {
    filters,
    window: data?.window ?? null,
    overview: data?.overview ?? null,
    filterOptions,
    totalRows,
    modules: visibleModules,
    loading,
    errorMessage,
    typeDrawerTarget,
    expandedModuleKeys,
    selectedMetricKeys,
    defaultScheme,
    customSchemes,
    activeSchemeId,
    activeSchemeName,
    activeSchemeSource,
    updateFilter,
    resetFilters,
    toggleModule,
    openTypeModal,
    closeTypeModal,
    reload,
    applyMetricScheme,
    applyTemporaryMetricScheme,
    createMetricScheme,
    overwriteMetricScheme,
    deleteMetricScheme,
  }
}
