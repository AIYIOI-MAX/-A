import DateRangePicker from '../../../shared/date/DateRangePicker'
import type { AccountOperationsFilters, AccountOperationsPayload } from '../types'

interface AccountOperationsFiltersProps {
  filters: AccountOperationsFilters
  payload: AccountOperationsPayload
  onDateRangeChange: (value: { startDate: string; endDate: string }) => void
  onFilterChange: <Key extends keyof AccountOperationsFilters>(
    key: Key,
    value: AccountOperationsFilters[Key],
  ) => void
  onReload: () => void
}

export default function AccountOperationsFilters({
  filters,
  payload,
  onDateRangeChange,
  onFilterChange,
  onReload,
}: AccountOperationsFiltersProps) {
  return (
    <section className="account-operations-toolbar">
      <div className="account-operations-toolbar__grid">
        <DateRangePicker
          label="统计区间"
          startDate={filters.startDate}
          endDate={filters.endDate}
          onApply={onDateRangeChange}
          secondaryButtonClassName="account-operations-secondary-button"
          primaryButtonClassName="account-operations-primary-button"
        />

        <label className="account-operations-toolbar__field">
          <span className="account-operations-toolbar__label">账户名</span>
          <select
            className="account-operations-select"
            value={filters.selectedAccount}
            onChange={(event) => onFilterChange('selectedAccount', event.target.value)}
          >
            {payload.filterOptions.accountOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="account-operations-toolbar__actions">
        <button type="button" className="account-operations-secondary-button" onClick={onReload}>
          刷新
        </button>
      </div>
    </section>
  )
}
