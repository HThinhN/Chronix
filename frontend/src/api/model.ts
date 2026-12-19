import { avatars } from '../assets/avatars'
import type { ProfileSummary } from '../types/profile'
import type { ReportProfile } from '../utils/reports'
import { api, ApiError } from './client'
import type { AccountDto, ArchiveDto, DayDto, Decimal } from './types'
import { weekLabel, type StudyDay } from '../types/study'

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
  const [accounts, rankings] = await Promise.all([api.accounts(), api.ranking()])
  const ranks = new Map(rankings.map((rank, index) => [String(rank.id), { rank, index }]))
  return accounts.map(account => {
    const profile = accountProfile(account)
    const result = ranks.get(profile.id)
    if (!result) return profile
    const learned = toUnits(result.rank.learned)
    return { ...profile, rank: result.index + 1, learningUnits: learned,
      learningMinutes: learned * 60 / 100, activeDays: result.rank.activeDays }
  })
}

export async function optionalArchive(id: string): Promise<ArchiveDto | undefined> {
  try {
    return await api.archive(id)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined
    throw error
  }
}

export function toUnits(value: Decimal): number {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value))
  if (!match) throw new Error('Invalid decimal amount returned by Chronix.')
  const units = Number(match[1] + match[2] + (match[3] ?? '').padEnd(2, '0'))
  if (!Number.isSafeInteger(units)) throw new Error('Amount exceeds the display precision limit.')
  return units
}

export function mapDays(days: DayDto[]): StudyDay[] {
  return days.map(day => ({
    id: String(day.date.id), date: day.date.studyDate,
    tickets: day.tickets.map(ticket => ({
      id: String(ticket.id), name: ticket.name, hundredths: toUnits(ticket.hours),
    })),
  }))
}

export async function loadProfile(id: string): Promise<ReportProfile> {
  const [account, archive, weekRows, storage, stats] = await Promise.all([
    api.account(id), optionalArchive(id), api.weeks(id), api.storage(id), api.statistics(id),
  ])
  const [days, weeks] = await Promise.all([
    archive ? api.dates(id).then(mapDays) : [],
    Promise.all(weekRows.map(async week => ({
      id: String(week.id), start: week.startDate, end: week.endDate, closed: week.closed,
      days: mapDays(await api.dates(id, String(week.id))),
    }))),
  ])
  const profile = { ...accountProfile(account), weeks, archive: archive ? {
    start: archive.startDate, end: archive.endDate, completed: archive.completed, days,
  } : undefined }
  const weekly = stats.weekly.toReversed().map(row => ({
    label: weekLabel(row.week.weekNumber - 1), start: row.week.startDate, end: row.week.endDate,
    closed: row.week.closed, earned: toUnits(row.earned), fee: toUnits(row.fee),
    net: toUnits(row.net), balance: toUnits(row.balance),
  }))
  const learned = toUnits(stats.learned)
  const report = {
    opening: 0, credit: toUnits(stats.archiveCredit),
    challenge: weekly.reduce((sum, row) => sum + row.earned, 0),
    fees: weekly.reduce((sum, row) => sum + row.fee, 0),
    weekly, closed: stats.closedWeeks, tickets: stats.tickets, learned,
    daily: stats.daily.map(row => ({ date: row.date, earned: toUnits(row.earned), count: row.tickets })),
    dailyAverage: toUnits(stats.dailyAverage), weeklyAverage: toUnits(stats.weeklyAverage), partial: false,
  }
  const balance = toUnits(storage.balance)
  const labels = { ARCHIVE_CREDIT: 'Archive credit', WEEK_CREDIT: 'Week credit', ADJUSTMENT: 'Adjustment', WEEKLY_FEE: 'Week fee' }
  return { ...profile, report, balance, balanceMinutes: balance * 60 / 100,
    activeDays: stats.activeDays, learningUnits: learned, learningMinutes: learned * 60 / 100, week: weekly.at(-1)?.label,
    storageHistory: storage.history.map(row => ({
      id: String(row.id), label: labels[row.kind] + (row.weekId == null ? '' :
        ' · Week ' + String(weekRows.find(week => week.id === row.weekId)?.weekNumber ?? '?').padStart(2, '0')),
      amount: toUnits(row.amount), createdAt: row.createdAt,
    })),
  }
}
