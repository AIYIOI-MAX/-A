import { BADGE_TONE_MAP } from '../constants'
import type {
  OverviewEvaluationStage,
  OverviewLifecycleStatus,
  OverviewLifecycleTag,
} from '../types'

type OverviewStatusBadgeTone = keyof typeof BADGE_TONE_MAP

type OverviewStatusBadgeProps = {
  label: string
  tone?: OverviewStatusBadgeTone
  title?: string
}

export function getStatusTone(status: OverviewLifecycleStatus): OverviewStatusBadgeTone {
  return status === '上线' ? 'online' : 'offline'
}

export function getTagTone(tag: OverviewLifecycleTag): OverviewStatusBadgeTone {
  switch (tag) {
    case '探索':
      return 'explore'
    case '起量':
      return 'growth'
    case '稳定':
      return 'stable'
    case '衰退':
      return 'decline'
    case '复投':
      return 'retry'
    case '尝试':
      return 'trial'
    case '停止':
      return 'stop'
    default:
      return 'neutral'
  }
}

export function getStageTone(_: OverviewEvaluationStage): OverviewStatusBadgeTone {
  return 'stage'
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
