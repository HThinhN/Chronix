import { avatars } from '../assets/avatars'
import type { ProfileSummary } from '../types/profile'

export const previousProfiles: ProfileSummary[] = [
  { id: 'nova', name: 'Nova', avatar: avatars[0].src, status: 'DELETED', activeDays: 18, learningMinutes: 1770, deletedOn: '13 Dec 2026', balanceMinutes: 1290 },
  { id: 'orion', name: 'Orion', avatar: avatars[2].src, status: 'DEAD', activeDays: 12, learningMinutes: 1140, week: 'Week 03', balanceMinutes: 450 },
]

export const demoProfile: ProfileSummary = {
  id: 'zerox',
  name: 'ZeroX',
  avatar: avatars[1].src,
  status: 'ACTIVE',
  activeDays: 24,
  learningMinutes: 2490,
  week: 'Week 03',
  balanceMinutes: 1290,
}
