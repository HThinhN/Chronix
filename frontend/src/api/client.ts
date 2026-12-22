import type { AccountDto, ArchiveDto, CloseDto, DateDto, DayDto, RangeInput, RankDto, ReportDto, StatementDto, TicketDto, WeekDto } from './types'

import { environment, origin, originMatchesEnvironment } from './environment'
const decimalFields = new Set(['hours', 'amount', 'balance', 'learned', 'earned', 'fee', 'net', 'dailyAverage', 'weeklyAverage', 'archiveCredit'])

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unexpected error. Please try again.'
}

async function requestResponse(path: string, method = 'GET', body?: BodyInit, json = false): Promise<Response> {
  if (!originMatchesEnvironment) {
    throw new ApiError(409, 'Chronix environment mismatch. Check the frontend API origin.')
  }
  let response: Response
  try {
    response = await fetch(origin + '/api' + path, {
      method,
      headers: { 'X-Chronix-Environment': environment, ...(json ? { 'Content-Type': 'application/json' } : {}) },
      body,
      signal: AbortSignal.timeout(15000),
    })
  } catch {
    throw new ApiError(0, 'Unable to reach Chronix API. Check that the backend is running, then refresh before retrying a change.')
  }
  if (response.headers.get('X-Chronix-Environment') !== environment) {
    throw new ApiError(409, 'Chronix environment mismatch. Check the frontend and backend startup modes.')
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    const fallback = ({ 400: 'Invalid input.', 403: 'Profile is read-only.', 404: 'Record not found.', 409: 'The requested change conflicts with existing data.', 413: 'Avatar must be at most 10 MiB.' } as Record<number, string>)[response.status]
    throw new ApiError(response.status, problem?.detail || fallback || 'The server could not complete the request.')
  }
  return response
}

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await requestResponse(path, method, body === undefined ? undefined : JSON.stringify(body), body !== undefined)
  if (response.status === 204) return undefined as T
  // Preserve the original decimal digits when the browser supports JSON source text.
  return JSON.parse(await response.text(), (key: string, value: unknown, context?: { source?: string }) =>
    decimalFields.has(key) && typeof value === 'number' ? context?.source ?? String(value) : value) as T
}

const account = (id: string) => '/accounts/' + encodeURIComponent(id)
const date = (id: string, dateId: string) => account(id) + '/dates/' + encodeURIComponent(dateId)
const week = (id: string, weekId: string) => account(id) + '/weeks/' + encodeURIComponent(weekId)
const periodDates = (id: string, weekId?: string) => account(id) + '/dates' + (weekId ? '?weekId=' + encodeURIComponent(weekId) : '')

export const api = {
  portalAvatar: async (id: string): Promise<Blob | undefined> => {
    try {
      const response = await requestResponse(account(id) + '/avatar')
      const blob = await response.blob()
      if (!['image/gif', 'image/png', 'image/jpeg', 'image/webp'].includes(blob.type) || !blob.size) {
        throw new ApiError(502, 'Invalid portal image returned by Chronix.')
      }
      return blob
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return undefined
      throw error
    }
  },
  savePortalAvatar: async (id: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    const response = await requestResponse(account(id) + '/avatar', 'PUT', form)
    if (response.status !== 204) throw new ApiError(502, 'Avatar save could not be confirmed.')
  },
  removePortalAvatar: async (id: string) => {
    const response = await requestResponse(account(id) + '/avatar', 'DELETE')
    if (response.status !== 204) throw new ApiError(502, 'Avatar removal could not be confirmed.')
  },
  accounts: () => request<AccountDto[]>('/accounts'),
  account: (id: string) => request<AccountDto>(account(id)),
  register: (body: { name: string; avatar: string }) => request<AccountDto>('/accounts', 'POST', body),
  deleteAccount: (id: string) => request<AccountDto>(account(id), 'DELETE'),
  permanentlyDeleteAccount: (id: string) => request<void>(account(id) + '/permanent', 'DELETE'),
  archive: (id: string) => request<ArchiveDto>(account(id) + '/archive'),
  saveArchive: (id: string, body: RangeInput) => request<ArchiveDto>(account(id) + '/archive', 'PUT', body),
  completeArchive: (id: string) => request<ArchiveDto>(account(id) + '/archive/complete', 'POST'),
  dates: (id: string, weekId?: string) => request<DayDto[]>(periodDates(id, weekId)),
  createDate: (id: string, studyDate: string, weekId?: string) => request<DateDto>(periodDates(id, weekId), 'POST', { studyDate }),
  editDate: (id: string, dateId: string, studyDate: string) => request<DateDto>(date(id, dateId), 'PUT', { studyDate }),
  deleteDate: (id: string, dateId: string) => request<void>(date(id, dateId), 'DELETE'),
  createTicket: (id: string, dateId: string, body: { name: string; hours: string }) => request<TicketDto>(date(id, dateId) + '/tickets', 'POST', body),
  editTicket: (id: string, dateId: string, ticketId: string, body: { name: string; hours: string }) => request<TicketDto>(date(id, dateId) + '/tickets/' + encodeURIComponent(ticketId), 'PUT', body),
  deleteTicket: (id: string, dateId: string, ticketId: string) => request<void>(date(id, dateId) + '/tickets/' + encodeURIComponent(ticketId), 'DELETE'),
  weeks: (id: string) => request<WeekDto[]>(account(id) + '/weeks'),
  createWeek: (id: string, body: RangeInput) => request<WeekDto>(account(id) + '/weeks', 'POST', body),
  editWeek: (id: string, weekId: string, body: RangeInput) => request<WeekDto>(week(id, weekId), 'PUT', body),
  closeWeek: (id: string, weekId: string) => request<CloseDto>(week(id, weekId) + '/close', 'POST'),
  storage: (id: string) => request<StatementDto>(account(id) + '/storage'),
  statistics: (id: string) => request<ReportDto>(account(id) + '/statistics'),
  ranking: () => request<RankDto[]>('/ranking'),
}
