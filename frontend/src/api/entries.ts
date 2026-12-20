import type { StudyDay } from '../types/study'
import { api } from './client'

export type StudyChange =
  | { kind: 'save-date'; day?: StudyDay; date: string }
  | { kind: 'delete-date'; day: StudyDay }
  | { kind: 'save-ticket'; day: StudyDay; ticketId?: string; name: string; hundredths: number }
  | { kind: 'delete-ticket'; day: StudyDay; ticketId: string }

function idOf(day: StudyDay) {
  if (!day.id) throw new Error('Missing server date ID. Refresh and try again.')
  return day.id
}

export function decimalHours(units: number) {
  if (!Number.isSafeInteger(units) || units <= 0) throw new Error('Invalid learning time.')
  return Math.floor(units / 100) + '.' + String(units % 100).padStart(2, '0')
}

// One user action maps to one API mutation; no whole-record overwrites.
export async function applyStudyChange(accountId: string, change: StudyChange, weekId?: string) {
  switch (change.kind) {
    case 'save-date':
      if (change.day) await api.editDate(accountId, idOf(change.day), change.date)
      else await api.createDate(accountId, change.date, weekId)
      break
    case 'delete-date':
      await api.deleteDate(accountId, idOf(change.day))
      break
    case 'save-ticket': {
      const body = { name: change.name, hours: decimalHours(change.hundredths) }
      if (change.ticketId) await api.editTicket(accountId, idOf(change.day), change.ticketId, body)
      else await api.createTicket(accountId, idOf(change.day), body)
      break
    }
    case 'delete-ticket':
      await api.deleteTicket(accountId, idOf(change.day), change.ticketId)
      break
  }
}
