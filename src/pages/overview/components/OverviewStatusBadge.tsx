import { BADGE_TONE_MAP } from '../constants'
import type { OverviewStatusBadgeTone } from './overviewStatusTone'

type OverviewStatusBadgeProps = {
  label: string
  tone?: OverviewStatusBadgeTone
  title?: string
}

function OverviewStatusBadge({
  label,
  tone = 'neutral',
  title,
}: OverviewStatusBadgeProps) {
  const palette = BADGE_TONE_MAP[tone]

  return (
    <span
      className="overview-badge"
      title={title}
      style={{
        color: palette.text,
        backgroundColor: palette.background,
        borderColor: palette.border,
      }}
    >
      {label}
    </span>
  )
}

export default OverviewStatusBadge
