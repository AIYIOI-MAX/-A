import { formatInteger } from '../utils/format'

type OverviewPageHeaderProps = {
  totalMaterials: number
}

function OverviewPageHeader({ totalMaterials }: OverviewPageHeaderProps) {
  return (
    <header className="overview-header">
      <div>
        <h1 className="overview-header__title">素材决策页</h1>
      </div>

      <div className="overview-header__meta">
        <span className="overview-header__meta-label">当前素材数</span>
        <strong className="overview-header__meta-value">
          {formatInteger(totalMaterials)}
        </strong>
      </div>
    </header>
  )
}

export default OverviewPageHeader
