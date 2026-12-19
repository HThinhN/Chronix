import type { ProfileSummary } from '../types/profile'
import { total, weekFee, weekLabel } from '../types/study.ts'

export function rankProfiles(profiles: ProfileSummary[]) {
  return profiles.toSorted((a, b) =>
    a.rank != null && b.rank != null ? a.rank - b.rank :
      b.learningMinutes - a.learningMinutes || b.activeDays - a.activeDays)
}

// Input is a saved record. Legacy preview profiles also have opening totals.
export function summarize(record: ProfileSummary) {
  const archive = record.archive
  const weeks = record.weeks ?? []
  const opening = Math.round((record.balanceMinutes ?? 0) * 100 / 60)
  const credit = archive?.completed ? total(archive.days) : 0
  const dates = new Map<string, { date: string, count: number, earned: number }>()
  let tickets = 0
  for (const day of [...(archive?.days ?? []), ...weeks.flatMap(week => week.days)]) {
    if (!day.tickets.length) continue
    const row = dates.get(day.date) ?? { date: day.date, count: 0, earned: 0 }
    row.count += day.tickets.length
    row.earned += total([day])
    tickets += day.tickets.length
    dates.set(day.date, row)
  }

  let balance = opening + credit
  let challenge = 0
  let closed = 0
  let closedHours = 0
  const weekly = weeks.map((week, index) => {
    const earned = total(week.days)
    const fee = week.closed ? weekFee : 0
    challenge += earned
    if (week.closed) {
      closed++
      closedHours += earned
    }
    balance += earned - fee
    return { label: weekLabel(index), start: week.start, end: week.end,
      closed: week.closed, earned, fee, net: earned - fee, balance }
  })
  const learned = Math.round(record.learningMinutes * 100 / 60) + total(archive?.days ?? []) + challenge
  const activeDays = record.activeDays || dates.size
  const report = {
    opening, credit, challenge, closed, fees: closed * weekFee, tickets, learned, weekly,
    daily: [...dates.values()].sort((a, b) => b.date.localeCompare(a.date)),
    dailyAverage: activeDays ? Math.round(learned / activeDays) : 0,
    weeklyAverage: closed ? Math.round(closedHours / closed) : 0,
    partial: !!(record.learningMinutes || record.activeDays || opening),
  }
  return { ...record, report, balance, activeDays, learningMinutes: learned * 60 / 100,
    week: weekly.at(-1)?.label ?? record.week, balanceMinutes: balance * 60 / 100 }
}

export type StorageRow = { id: string; label: string; amount: number; createdAt: string }
export type ReportProfile = ReturnType<typeof summarize> & { storageHistory?: StorageRow[] }
