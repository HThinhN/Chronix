import { avatars } from '../assets/avatars'
import type { ProfileSummary } from '../types/profile'

export const previousProfiles: ProfileSummary[] = [
  { id: 'nova', name: 'Nova', avatar: avatars[0].src, status: 'DELETED', activeDays: 18, learningMinutes: 1770 },
  { id: 'orion', name: 'Orion', avatar: avatars[2].src, status: 'DEAD', activeDays: 12, learningMinutes: 1140 },
]

export const demoProfile: ProfileSummary = {
  id: 'zerox',
  name: 'ZeroX',
  avatar: avatars[1].src,
  status: 'ACTIVE',
  activeDays: 24,
  learningMinutes: 2490,
}
