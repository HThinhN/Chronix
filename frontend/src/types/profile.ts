import type { Archive, Week } from './study'

export interface Profile {
  id: string
  name: string
  avatar: string
  status: 'ACTIVE' | 'DEAD' | 'DELETED'
}

export interface ProfileSummary extends Profile {
  archive?: Archive
  weeks?: Week[]
  week?: string
  balanceMinutes?: number
  deletedOn?: string
  activeDays: number
  learningMinutes: number
}
