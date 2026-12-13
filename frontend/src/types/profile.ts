export interface Profile {
  id: string
  name: string
  avatar: string
  status: 'ACTIVE' | 'DEAD' | 'DELETED'
}

export interface ProfileSummary extends Profile {
  activeDays: number
  learningMinutes: number
}
