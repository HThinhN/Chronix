import { useEffect, useRef, useState, type FormEvent } from 'react'
import { dateLabel, hours, parseHours, total, type StudyDay, type Ticket } from '../../types/study'

import { Calendar } from './StudyDays'

function DateField({ label, name, initial = '' }: { label: string, name: string, initial?: string }) {
  const [value, setValue] = useState(initial)
  return <label>{label}
    <span className="date-field">
      <Calendar />
      <input type="date" name={name} value={value} onChange={event => setValue(event.target.value)}
        aria-label={label} required />
      <span aria-hidden="true">{value ? dateLabel(value) : 'Select date'}</span>
    </span>
  </label>
}

export type Entry =
  | { kind: 'range', start: string, end: string, create: boolean }
  | { kind: 'delete-date', day: StudyDay }
  | { kind: 'date', day?: StudyDay }
  | { kind: 'ticket', day: StudyDay, ticket?: Ticket }
  | { kind: 'confirm', title: string, message: string, accept: () => void }

export default function EntryDialog({ entry, days, close, saveDays, saveRange, affectsStorage }: {
  affectsStorage: boolean
  entry: Entry
  days: StudyDay[]
  close: () => void
  saveDays: (days: StudyDay[], selected?: string) => void
  saveRange: (start: string, end: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const ticket = entry.kind === 'ticket' ? entry.ticket : undefined
  const title = entry.kind === 'range' ? (entry.create ? 'Create Archive' : 'Edit Archive')
    : entry.kind === 'date' ? (entry.day ? 'Edit date' : 'Add date')
    : entry.kind === 'delete-date' ? 'Delete date'
    : entry.kind === 'ticket' ? (ticket ? 'Edit ticket' : 'Add ticket') : entry.title
  const deleting = entry.kind === 'delete-date'
  const confirm = entry.kind === 'confirm' || deleting

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('input:not([type=date]), .secondary')?.focus()
    return () => dialog.close()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const read = (key: string) => String(data.get(key) ?? '').trim()
    if (entry.kind === 'confirm') return entry.accept()
    if (entry.kind === 'delete-date') return saveDays(days.filter(day => day.date !== entry.day.date))
    if (entry.kind === 'range') {
      if (!read('start') || !read('end')) return setError('Choose both dates.')
      return saveRange(read('start'), read('end'))
    }
    if (entry.kind === 'date') {
      const date = read('date')
      if (!date) return setError('Choose a learning date.')
      if (days.some(d => d !== entry.day && d.date === date)) return setError('This date already exists.')
      const updated = [...days.filter(d => d !== entry.day), { date, tickets: entry.day?.tickets ?? [] }]
      return saveDays(updated.sort((a, b) => a.date.localeCompare(b.date)), date)
    }
    const name = read('name')
    const hundredths = parseHours(read('hours'))
    if (!name) return setError('Enter a ticket name.')
    if (!hundredths) return setError('Enter positive hours with up to two decimal places.')
    const item = { id: ticket?.id ?? crypto.randomUUID(), name, hundredths }
    const current = entry.day.tickets
    const tickets = ticket ? current.map(t => t === ticket ? item : t) : [...current, item]
    const next = days.map(d => d === entry.day ? { ...d, tickets } : d)
    if (!Number.isSafeInteger(total(next))) return setError('Total hours are too large.')
    saveDays(next, entry.day.date)
  }

  return (
    <dialog ref={ref} className="entry" data-kind={entry.kind} aria-labelledby="entry-title" onCancel={close}>
      <form onSubmit={submit} noValidate onInput={() => setError('')}>
        <header>
          {deleting && <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17" />
          </svg>}
          <h1 id="entry-title">{title}</h1>
          <button type="button" aria-label="Close" onClick={close}>×</button></header>
        {entry.kind === 'range' && <>
          <DateField label="Start Date" name="start" initial={entry.start} />
          <DateField label="End Date" name="end" initial={entry.end} />
          <p>Choose the date range for your learning history.</p>
        </>}
        {entry.kind === 'date' && <>
          <DateField label="Learning date" name="date" initial={entry.day?.date} />
          <p>{entry.day ? 'All tickets will move to the new date.' : 'Choose a date to organize learning tickets.'}</p>
        </>}
        {entry.kind === 'ticket' && <>
          <p>{dateLabel(entry.day.date)}</p>
          <label>Ticket name<input name="name" defaultValue={ticket?.name} required /></label>
          <label>Learning time (hours)<input name="hours" inputMode="decimal" placeholder="1.5"
            defaultValue={ticket && ticket.hundredths / 100} required /></label>
          <p>1.5 h = 1 h 30 min</p>
        </>}
        {entry.kind === 'confirm' && <p>{entry.message}</p>}
        {deleting && <div>
          <p>Delete {dateLabel(entry.day.date)}{entry.day.tickets.length > 0 &&
            <> and {entry.day.tickets.length} {entry.day.tickets.length === 1 ? 'ticket' : 'tickets'} ({hours(total([entry.day]))})</>}?</p>
          {entry.day.tickets.length > 0 && <p>{affectsStorage
            ? 'Your Storage balance will be recalculated.'
            : 'Your current Storage balance will not change.'}</p>}
          <p>This cannot be undone.</p>
        </div>}
        {error && <strong role="alert">{error}</strong>}
        <footer>
          {!confirm && <button type="button" className="secondary" onClick={close}>Cancel</button>}
          <button type="submit" className="week-action">{confirm ? 'Yes'
            : entry.kind === 'ticket' ? 'Save ticket'
            : entry.kind === 'date' ? (entry.day ? 'Save date' : 'Create date')
            : entry.create ? 'Create Archive' : 'Save changes'}</button>
          {confirm && <button type="button" className="secondary" onClick={close}>No</button>}
        </footer>
      </form>
    </dialog>
  )
}
