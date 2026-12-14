import type { ProfileSummary } from '../types/profile'
import type { StudyDay, Ticket, Week } from '../types/study'

function validTicket(ticket: Ticket) {
  return typeof ticket?.id === 'string' && typeof ticket.name === 'string'
    && Number.isSafeInteger(ticket.hundredths) && ticket.hundredths > 0
}

function validDay(day: StudyDay) {
  return typeof day?.date === 'string' && Array.isArray(day.tickets)
    && day.tickets.every(validTicket)
}

function validWeeks(weeks: Week[]) {
  return Array.isArray(weeks) && weeks.every((week, index) =>
    typeof week?.start === 'string' && typeof week.end === 'string'
    && typeof week.closed === 'boolean' && (week.closed || index === weeks.length - 1)
    && Array.isArray(week.days) && week.days.every(validDay))
}

function validProfile(profile: ProfileSummary) {
  const archive = profile?.archive
  return typeof profile?.id === 'string' && typeof profile.name === 'string'
    && typeof profile.avatar === 'string' && ['ACTIVE', 'DEAD', 'DELETED'].includes(profile.status)
    && Number.isFinite(profile.activeDays) && Number.isFinite(profile.learningMinutes)
    && (profile.weeks === undefined || (archive?.completed && validWeeks(profile.weeks)))
    && (profile.balanceMinutes == null || Number.isFinite(profile.balanceMinutes))
    && (archive === undefined || (typeof archive?.start === 'string' && typeof archive.end === 'string'
      && typeof archive.completed === 'boolean' && Array.isArray(archive.days) && archive.days.every(validDay)))
}

export function readProfiles(key: string): ProfileSummary[] | null {
  const saved = localStorage.getItem(key)
  if (saved === null) return null
  const records: unknown = JSON.parse(saved)
  if (!Array.isArray(records) || !records.length || !records.every(validProfile)
    || new Set(records.map(profile => profile.id)).size !== records.length
    || records.filter(profile => profile.status === 'ACTIVE').length > 1) {
    throw new Error('Invalid profile data')
  }
  return records
}
