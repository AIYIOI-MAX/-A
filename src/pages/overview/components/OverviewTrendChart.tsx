import { useMemo, useState } from 'react'
import { TREND_METRIC_OPTIONS } from '../constants'
import type { OverviewMaterialDetail } from '../types'
import {
  formatCurrency,
  formatInteger,
  formatPercent,
  formatRatio,
} from '../utils/format'

type TrendMetricKey = (typeof TREND_METRIC_OPTIONS)[number]['key']

type OverviewTrendChartProps = {
  material: OverviewMaterialDetail
}

function isFiniteMetricValue(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function formatMetricByType(
  metricKey: TrendMetricKey,
  value: number | null | undefined,
) {
  if (!isFiniteMetricValue(value)) {
    return '--'
  }

  switch (metricKey) {
    case 'spend':
      return formatCurrency(value)
    case 'messageLead':
    case 'newCustomerDeal':
      return formatInteger(value)
    case 'roi':
      return formatRatio(value)
    default:
      return formatPercent(value, metricKey === 'threeSecondRate' ? 0 : 1)
  }
}

function buildPath(values: Array<number | null>, width: number, height: number) {
  if (values.length === 0) {
    return ''
  }

  const numericValues = values.filter(isFiniteMetricValue)
  if (numericValues.length === 0) {
    return ''
  }

  const maxValue = Math.max(...numericValues, 0)
  const minValue = Math.min(...numericValues, 0)
  const range = maxValue - minValue || 1

  return values
    .map((value, index) => {
      if (!isFiniteMetricValue(value)) {
        return null
      }

      const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width
      const y = height - ((value - minValue) / range) * height
      const previousValue = index > 0 ? values[index - 1] : null
      return `${index === 0 || !isFiniteMetricValue(previousValue) ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .filter((segment): segment is string => Boolean(segment))
    .join(' ')
}

function buildAreaPath(path: string, width: number, height: number) {
  if (!path) {
    return ''
  }

  return `${path} L ${width} ${height} L 0 ${height} Z`
}

function OverviewTrendChart({ material }: OverviewTrendChartProps) {
  const [metricKey, setMetricKey] = useState<TrendMetricKey>('spend')

  const metricConfig = TREND_METRIC_OPTIONS.find((item) => item.key === metricKey)
    ?? TREND_METRIC_OPTIONS[0]

  const values = useMemo(
    () => material.trend.map((item) => item[metricKey]),
    [material.trend, metricKey],
  )

  const path = useMemo(() => buildPath(values, 760, 200), [values])
  const areaPath = useMemo(
    () => (values.every(isFiniteMetricValue) ? buildAreaPath(path, 760, 200) : ''),
    [path, values],
  )

  const recentValue = material.comparison.recent3[metricKey]
  const previousValue = material.comparison.previous3[metricKey]
  const delta = !isFiniteMetricValue(recentValue) || !isFiniteMetricValue(previousValue)
    ? null
    : previousValue === 0
      ? recentValue === 0
        ? 0
        : 1
      : (recentValue - previousValue) / previousValue

  const deltaText = delta === null
    ? '--'
    : delta === 0
    ? '持平'
    : `${delta > 0 ? '+' : ''}${(delta * 100).toFixed(0)}%`

  return (
    <section className="overview-modal__section">
      <div className="overview-panel__header">
        <div>
          <h4 className="overview-modal__section-title">趋势图区</h4>
        </div>
        <div className="overview-trend__pills">
          {TREND_METRIC_OPTIONS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={[
                'overview-trend__pill',
                metricKey === item.key ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setMetricKey(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overview-trend__compare">
        <div className="overview-trend__card">
          <span>近3天</span>
          <strong>{formatMetricByType(metricKey, recentValue)}</strong>
        </div>
        <div className="overview-trend__card">
          <span>前3天</span>
          <strong>{formatMetricByType(metricKey, previousValue)}</strong>
        </div>
        <div className="overview-trend__card">
          <span>变化</span>
          <strong>{deltaText}</strong>
        </div>
      </div>

      {material.trend.length > 0 ? (
        <>
          <div className="overview-trend__chart">
            <svg viewBox="0 0 760 220" preserveAspectRatio="none">
              <defs>
                <linearGradient id="overview-trend-gradient" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              <rect x="0" y="0" width="760" height="220" rx="20" fill="#f8fbff" />
              {areaPath ? (
                <path
                  d={areaPath}
                  fill="url(#overview-trend-gradient)"
                />
              ) : null}
              {path ? (
                <path
                  d={path}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : null}
            </svg>
          </div>

          <div className="overview-trend__axis">
            {material.trend.map((item) => (
              <div key={item.date} className="overview-trend__axis-item">
                <span>{item.date.slice(5)}</span>
                <strong>
                  {formatMetricByType(metricKey, item[metricKey])}
                </strong>
              </div>
            ))}
          </div>

          <p className="overview-trend__hint">
            当前展示 {metricConfig.label} 在判定日期附近的近 6 天趋势，对比窗口为近 3 天 vs 前 3 天。
          </p>
        </>
      ) : (
        <div className="overview-modal__detail-state">
          <p className="overview-modal__hint">
            当前判定日期对应的近 6 天窗口没有命中投放记录，暂时没有可绘制的趋势。
          </p>
        </div>
      )}
    </section>
  )
}

export default OverviewTrendChart
