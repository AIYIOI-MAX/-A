import DateRangePicker from '../../../shared/date/DateRangePicker'
import {
  ACCOUNT_OPERATIONS_RANGE_PRESETS,
  buildRelativeAccountOperationsRange,
} from '../constants'
import type { AccountOperationsFilters as AccountOperationsFilterState, AccountOperationsOption } from '../types'
import AccountOperationsFilterSelect from './AccountOperationsFilterSelect'

interface AccountOperationsFiltersProps {
  filters: AccountOperationsFilterState
  typeOptions: AccountOperationsOption[]
  moduleOptions: AccountOperationsOption[]
  accountOptions: AccountOperationsOption[]
  onDateRangeChange: (value: { startDate: string; endDate: string }) => void
  onQuickRangeChange: (days: number) => void
  onFilterChange: <Key extends keyof AccountOperationsFilterState>(
    key: Key,
    value: AccountOperationsFilterState[Key],
  ) => void
  onReset: () => void
  onReload: () => void
}

function getRangeLength(startDate: string, endDate: string) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  const duration = end.getTime() - start.getTime()
  if (Number.isNaN(duration) || duration < 0) {
    return null
  }

  return Math.floor(duration / (24 * 60 * 60 * 1000)) + 1
}

export default function AccountOperationsFilters({
  filters,
  typeOptions,
  moduleOptions,
  accountOptions,
  onDateRangeChange,
  onQuickRangeChange,
  onFilterChange,
  onReset,
  onReload,
}: AccountOperationsFiltersProps) {
  const currentRangeLength = getRangeLength(filters.startDate, filters.endDate)

  return (
    <section className="account-operations-toolbar">
      <div className="account-operations-toolbar__topline">
        <div>
          <div className="account-operations-toolbar__eyebrow">Filters</div>
          <h2 className="account-operations-toolbar__title">观察窗口与范围筛选</h2>
        </div>

        <div className="account-operations-toolbar__actions">
          <button
            type="button"
            className="account-operations-secondary-button"
            onClick={onReset}
          >
            重置
          </button>
          <button
            type="button"
            className="account-operations-secondary-button"
            onClick={onReload}
          >
            刷新
          </button>
        </div>
      </div>

      <div className="account-operations-toolbar__layout">
        <div className="account-operations-toolbar__date">
          <DateRangePicker
            label="观察窗口"
            startDate={filters.startDate}
            endDate={filters.endDate}
            onApply={onDateRangeChange}
            secondaryButtonClassName="account-operations-secondary-button"
            primaryButtonClassName="account-operations-primary-button"
          />

          <div className="account-operations-toolbar__presets" aria-label="快捷日期范围">
            {ACCOUNT_OPERATIONS_RANGE_PRESETS.map((preset) => {
              const presetRange = buildRelativeAccountOperationsRange(preset.days)
              const active = currentRangeLength === preset.days
                && presetRange.startDate === filters.startDate
                && presetRange.endDate === filters.endDate

              return (
                <button
                  key={preset.days}
                  type="button"
                  className={`account-operations-toolbar__preset${active ? ' is-active' : ''}`}
                  onClick={() => onQuickRangeChange(preset.days)}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="account-operations-toolbar__grid">
          <label className="account-operations-toolbar__field">
            <span className="account-operations-toolbar__label">类型</span>
            <AccountOperationsFilterSelect
              value={filters.selectedType}
              options={typeOptions}
              onChange={(value) => onFilterChange('selectedType', value)}
            />
          </label>

          <label className="account-operations-toolbar__field">
            <span className="account-operations-toolbar__label">模块</span>
            <AccountOperationsFilterSelect
              value={filters.selectedModule}
              options={moduleOptions}
              onChange={(value) => onFilterChange('selectedModule', value)}
            />
          </label>

          <label className="account-operations-toolbar__field">
            <span className="account-operations-toolbar__label">账户</span>
            <AccountOperationsFilterSelect
              value={filters.selectedAccount}
              options={accountOptions}
              onChange={(value) => onFilterChange('selectedAccount', value)}
            />
          </label>
        </div>
      </div>

      <p className="account-operations-toolbar__hint">
        顶部筛选只控制主页面数据范围，不会自动打开账户、计划或素材详情。
      </p>
    </section>
  )
}
