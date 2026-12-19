export interface Ticket {
  id: string
  name: string
  hundredths: number
}

export interface StudyDay {
  id?: string
  date: string
  tickets: Ticket[]
}

export interface Archive {
  start: string
  end: string
  completed: boolean
  days: StudyDay[]
}

export function parseHours(input: string) {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(input.trim())
  if (!match) return null
  const units = Number(match[1] + (match[2] ?? '').padEnd(2, '0'))
  return Number.isSafeInteger(units) && units > 0 ? units : null
}

export function hours(units: number): string {
  if (units < 0) return '-' + hours(-units)
  return Math.floor(units / 100) + '.' + String(units % 100).padStart(2, '0').replace(/0$/, '') + ' h'
}

export function total(days: StudyDay[]) {
  return days.reduce((sum, day) =>
    day.tickets.reduce((subtotal, ticket) => subtotal + ticket.hundredths, sum), 0)
}

export function dateLabel(date: string, year = true) {
  const [yyyy, mm, dd] = date.split('-')
  return dd + ' ' + 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(mm) - 1]
    + (year ? ' ' + yyyy : '')
}

export function sampleArchive(completed: boolean): Archive {
  const values = [[150, 100], [150], [75, 225], [100]]
  return {
    start: '2026-12-01', end: '2026-12-06', completed,
    days: values.map((row, i) => ({
      date: '2026-12-0' + (i + 1),
      tickets: row.map((hundredths, j) => ({
        id: String(j), name: j ? 'SQL Practice' : 'TECHR-' + (24 + i), hundredths,
      })),
    })),
  }
}

export interface Week {
  id?: string
  start: string
  end: string
  days: StudyDay[]
  closed: boolean
}

export function weekLabel(index: number) {
  return 'Week ' + String(index + 1).padStart(2, '0')
}

export interface CloseOutcome { balance: number; status: 'ACTIVE' | 'DEAD' | 'DELETED'; charged: boolean }

export const weekFee = 1000

export function weekNet(week: Week) {
  return total(week.days) - (week.closed ? weekFee : 0)
}
