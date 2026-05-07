import { describe, expect, it } from 'vitest'
import {
  buildModalScopeKind,
  buildModuleOverviewScopes,
  buildTypeOverviewScopes,
  ensureFixedMetricItems,
} from './useKpiProgressPage'
import type { KpiMetricOption, KpiProgressItem, KpiProgressPayload } from '../types'
import { applyKpiFilterChange } from '../utils/filters'
import { buildExpectedTarget, buildProgressRate } from '../utils/progress'

const fallbackMetricOptions: KpiMetricOption[] = [
  {
    value: 'adCost',
    label: '消费',
    goalDirection: 'higher_is_better',
  },
  {
    value: 'messageLead',
    label: '留资',
    goalDirection: 'higher_is_better',
  },
  {
    value: 'roi',
    label: '投产比',
    goalDirection: 'higher_is_better',
  },
  {
    value: 'newRevenue',
    label: '业绩',
    goalDirection: 'higher_is_better',
  },
]

function createPayload(overrides: Partial<KpiProgressPayload> = {}): KpiProgressPayload {
  return {
    targetMonth: '2026-04',
    selectedType: 'all',
    selectedModule: 'all',
    summary: {
      targetCount: 1,
      achievedCount: 0,
      pendingCount: 1,
      averageCompletionRate: 0.3,
    },
    items: [
      {
        id: 1,
        targetMonth: '2026-04',
        selectedType: 'all',
        selectedModule: 'all',
        metricKey: 'adCost',
        metricLabel: '消费',
        targetValue: 100,
        goalDirection: 'higher_is_better',
        remark: '',
        enabled: true,
        createdAt: null,
        updatedAt: null,
        actualValue: 30,
        completionRate: 0.3,
        achievementStatus: '待改善',
      },
    ],
    filterOptions: {
      typeOptions: [{ value: 'all', label: '全部' }],
      moduleOptions: [{ value: 'all', label: '全部' }],
    },
    metricOptions: [],
    actualDateRange: {
      startDate: '2026-04-01',
      endDate: '2026-04-21',
    },
    ...overrides,
  }
}

function createItem(overrides: Partial<KpiProgressItem> = {}): KpiProgressItem {
  return {
    id: 1,
    targetMonth: '2026-04',
    selectedType: 'all',
    selectedModule: 'all',
    metricKey: 'adCost',
    metricLabel: '消费',
    targetValue: 1000,
    goalDirection: 'higher_is_better',
    remark: '',
    enabled: true,
    createdAt: null,
    updatedAt: null,
    actualValue: 450,
    completionRate: 0.45,
    achievementStatus: '待改善',
    ...overrides,
  }
}

describe('kpi progress view model helpers', () => {
  it('fills missing KPI metrics while keeping the configured item order', () => {
    const payload = ensureFixedMetricItems(createPayload(), fallbackMetricOptions)

    expect(payload.items).toHaveLength(4)
    expect(payload.items.map((item) => item.metricKey)).toEqual([
      'adCost',
      'messageLead',
      'roi',
      'newRevenue',
    ])
    expect(payload.items[1]).toMatchObject({
      metricKey: 'messageLead',
      metricLabel: '留资',
      targetValue: null,
      achievementStatus: '未配置',
      selectedType: 'all',
      selectedModule: 'all',
    })
  })

  it('keeps type overview ordered as all -> 医生号 -> 本地推 -> others', () => {
    const scopes = buildTypeOverviewScopes([
      { value: '未分类', label: '未分类', modules: [] },
      { value: '医生号', label: '医生号', modules: [] },
      { value: 'all', label: '全部', modules: [] },
      { value: '本地推', label: '本地推', modules: [] },
    ])

    expect(scopes).toEqual([
      { selectedType: 'all', selectedModule: 'all' },
      { selectedType: '医生号', selectedModule: 'all' },
      { selectedType: '本地推', selectedModule: 'all' },
      { selectedType: '未分类', selectedModule: 'all' },
    ])
  })

  it('switches modal sidebar from type list to module list based on selected type', () => {
    const typeOptions = [
      {
        value: '本地推',
        label: '本地推',
        modules: [
          { value: 'all', label: '全部' },
          { value: '广审类', label: '广审类' },
          { value: '微整填充', label: '微整填充' },
        ],
      },
    ]

    expect(buildModalScopeKind('all')).toBe('type')
    expect(buildModalScopeKind('本地推')).toBe('module')
    expect(buildModuleOverviewScopes('all', typeOptions)).toEqual([])
    expect(buildModuleOverviewScopes('本地推', typeOptions)).toEqual([
      { selectedType: '本地推', selectedModule: 'all' },
      { selectedType: '本地推', selectedModule: '广审类' },
      { selectedType: '本地推', selectedModule: '微整填充' },
    ])
  })

  it('resets selectedModule to all when selectedType changes', () => {
    const nextFilters = applyKpiFilterChange(
      {
        targetMonth: '2026-04',
        selectedType: '本地推',
        selectedModule: '微整填充',
      },
      'selectedType',
      '医生号',
    )

    expect(nextFilters).toEqual({
      targetMonth: '2026-04',
      selectedType: '医生号',
      selectedModule: 'all',
    })
  })

  it('scales paced metrics by month progress when building expected target', () => {
    const payload = createPayload()
    const item = createItem({
      metricKey: 'adCost',
      targetValue: 1000,
      actualValue: 450,
    })

    expect(buildExpectedTarget(item, payload)).toBe(700)
    expect(buildProgressRate(item, payload)).toBeCloseTo(450 / 700, 6)
  })

  it('keeps efficiency metrics on full target instead of month pace', () => {
    const payload = createPayload()
    const item = createItem({
      metricKey: 'roi',
      metricLabel: '投产比',
      targetValue: 2,
      actualValue: 1.91,
    })

    expect(buildExpectedTarget(item, payload)).toBe(2)
    expect(buildProgressRate(item, payload)).toBeCloseTo(1.91 / 2, 6)
  })

  it('treats 业绩 as newRevenue for paced progress', () => {
    const payload = createPayload()
    const item = createItem({
      metricKey: 'newRevenue',
      metricLabel: '业绩',
      targetValue: 2_000_000,
      actualValue: 585_308.4,
    })

    expect(buildExpectedTarget(item, payload)).toBe(1_400_000)
    expect(buildProgressRate(item, payload)).toBeCloseTo(585_308.4 / 1_400_000, 6)
  })
})
