import type {
  OverviewLifecycleStatus,
  OverviewLifecycleTag,
} from '../types'

import { BADGE_TONE_MAP } from '../constants'

export type OverviewStatusBadgeTone = keyof typeof BADGE_TONE_MAP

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
