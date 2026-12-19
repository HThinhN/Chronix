import { avatars } from '../assets/avatars'
import type { ProfileSummary } from '../types/profile'
import { summarize } from '../utils/reports'
import { api, ApiError } from './client'
import type { AccountDto, ArchiveDto } from './types'

export function accountProfile(account: AccountDto): ProfileSummary {
  return {
    id: String(account.id), name: account.name, status: account.status,
    avatar: account.avatar && account.avatar !== 'default' ? account.avatar : avatars[0].src,
    deletedOn: account.deletedOn ? new Date(account.deletedOn + 'T00:00:00Z').toLocaleDateString('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: 'short', year: 'numeric',
    }) : undefined,
    activeDays: 0, learningMinutes: 0, balanceMinutes: 0,
  }
}

export async function loadDirectory() {
  return (await api.accounts()).map(accountProfile)
}

export async function optionalArchive(id: string): Promise<ArchiveDto | undefined> {
  try {
    return await api.archive(id)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined
    throw error
  }
}

export async function loadProfile(id: string) {
  const [account, archive] = await Promise.all([api.account(id), optionalArchive(id)])
  return summarize({ ...accountProfile(account), archive: archive ? {
    start: archive.startDate, end: archive.endDate, completed: archive.completed, days: [],
  } : undefined })
}
