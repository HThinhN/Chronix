import { useEffect, useRef, useState, type FormEvent } from 'react'
import { dateLabel, hours, parseHours, total, type StudyDay, type Ticket } from '../../types/study'

import type { StudyChange } from '../../api/entries'
import { useAction } from '../../api/useAction'
import { createId } from '../../utils/createId'
import TicketIcon from './TicketIcon'
import { Calendar } from './StudyDays'

type Field = 'start' | 'end' | 'date' | 'name' | 'hours'

function FieldError({ field, message }: { field: Field, message?: string }) {
  return message && <span id={field + '-error'} role="alert">
    <span aria-hidden="true" />{message}
  </span>
}

export type Entry =
  | { kind: 'range', start: string, end: string, create: boolean, week?: boolean }
  | { kind: 'delete-ticket', day: StudyDay, ticket: Ticket }
  | { kind: 'delete-date', day: StudyDay }
  | { kind: 'date', day?: StudyDay }
  | { kind: 'ticket', day: StudyDay, ticket?: Ticket }
  | { kind: 'complete-archive', accept: () => void | Promise<void> }

export default function EntryDialog({ entry, days, close, saveDays, saveRange, affectsStorage }: {
  affectsStorage: boolean
  entry: Entry
  days: StudyDay[]
  close: () => void
  saveDays: (days: StudyDay[], selected?: string, change?: StudyChange) => void | Promise<void>
  saveRange: (start: string, end: string) => void | Promise<void>
}) {
  const action = useAction()
  const ref = useRef<HTMLDialogElement>(null)
  const ticket = entry.kind === 'ticket' ? entry.ticket : undefined
  const [values, setValues] = useState({
    start: entry.kind === 'range' ? entry.start : '',
    end: entry.kind === 'range' ? entry.end : '',
    date: entry.kind === 'date' ? entry.day?.date ?? '' : '',
    name: ticket?.name ?? '',
    hours: ticket ? String(ticket.hundredths / 100) : '',
  })
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const units = parseHours(values.hours)
  const errors: Partial<Record<Field, string>> = {}
  if (entry.kind === 'range') {
    if (!values.start) errors.start = 'Choose a start date.'
    if (!values.end) errors.end = 'Choose an end date.'
  } else if (entry.kind === 'date') {
    if (!values.date) errors.date = 'Choose a learning date.'
    else if (days.some(d => d !== entry.day && d.date === values.date)) errors.date = 'This date already exists.'
  } else if (entry.kind === 'ticket') {
    if (!values.name.trim()) errors.name = 'Ticket name is required.'
    if (!values.hours.trim()) errors.hours = 'Learning time is required.'
    else if (!units) {
      errors.hours = /^-/.test(values.hours.trim()) || /^0+([.,]0+)?$/.test(values.hours.trim())
        ? 'Enter a positive number of hours.'
        : 'Use a positive number with up to two decimal places.'
    } else if (!Number.isSafeInteger(total(days) - (ticket?.hundredths ?? 0) + units)) {
      errors.hours = 'Total hours are too large.'
    }
  }
  const invalid = Object.keys(errors).length > 0

  function fieldProps(field: Field) {
    const showError = touched[field] && !!errors[field]
    return {
      name: field, value: values[field], required: true, disabled: action.pending,
      'aria-invalid': !!showError,
      'aria-describedby': showError ? field + '-error' : undefined,
      onBlur: () => setTouched(previous => ({ ...previous, [field]: true })),
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value
        setValues(previous => ({ ...previous, [field]: value }))
        setTouched(previous => field === 'hours'
          ? { ...previous, name: true, hours: true } : { ...previous, [field]: true })
      },
    }
  }

  function dateField(field: 'start' | 'end' | 'date', label: string) {
    return <label>{label}
      <span className="date-field">
        <Calendar />
        <input type="date" {...fieldProps(field)} aria-label={label} />
        <span aria-hidden="true">{values[field] ? dateLabel(values[field]) : 'Select date'}</span>
      </span>
      <FieldError field={field} message={touched[field] ? errors[field] : undefined} />
    </label>
  }

  const seconds = units ? (units % 100) * 36 : 0
  const title = entry.kind === 'range' ? entry.week ? (entry.create ? 'New week' : 'Edit week') : (entry.create ? 'Create Archive' : 'Edit Archive')
    : entry.kind === 'date' ? (entry.day ? 'Edit date' : 'Add date')
    : entry.kind === 'delete-ticket' ? 'Delete ticket'
    : entry.kind === 'delete-date' ? 'Delete date'
    : entry.kind === 'ticket' ? (ticket ? 'Edit ticket' : 'Add ticket') : 'Complete Archive'
  const deleting = entry.kind === 'delete-date' || entry.kind === 'delete-ticket'
  const confirm = entry.kind === 'complete-archive' || deleting

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('input:not([type=date]), .secondary')?.focus()
    return () => dialog.close()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (invalid || action.pending) return
    void action.run(save)
  }

  function save() {
    if (entry.kind === 'complete-archive') return entry.accept()
    if (entry.kind === 'delete-ticket') {
      const tickets = entry.day.tickets.filter(item => item.id !== entry.ticket.id)
      return saveDays(days.map(day => day === entry.day ? { ...day, tickets } : day), entry.day.date,
        { kind: 'delete-ticket', day: entry.day, ticketId: entry.ticket.id })
    }
    if (entry.kind === 'delete-date') return saveDays(days.filter(day => day.date !== entry.day.date), undefined, { kind: 'delete-date', day: entry.day })
    if (entry.kind === 'range') return saveRange(values.start, values.end)
    if (entry.kind === 'date') {
      const { date } = values
      const updated = [...days.filter(d => d !== entry.day), { ...entry.day, date, tickets: entry.day?.tickets ?? [] }]
      return saveDays(updated.sort((a, b) => a.date.localeCompare(b.date)), date,
        { kind: 'save-date', day: entry.day, date })
    }
    if (!units) return
    const item = { id: ticket?.id ?? createId(), name: values.name.trim(), hundredths: units }
    const current = entry.day.tickets
    const tickets = ticket ? current.map(t => t === ticket ? item : t) : [...current, item]
    const next = days.map(d => d === entry.day ? { ...d, tickets } : d)
    return saveDays(next, entry.day.date, { kind: 'save-ticket', day: entry.day, ticketId: ticket?.id, name: item.name, hundredths: units })
  }

  return (
    <dialog ref={ref} className="entry" data-kind={entry.kind} data-confirm={confirm || undefined} aria-labelledby="entry-title" onCancel={event => { if (action.pending) event.preventDefault(); else close() }}>
      <form onSubmit={submit} noValidate>
        <header>
          {entry.kind === 'complete-archive' && <TicketIcon action="add" />}
          {deleting && <TicketIcon action="delete" />}
          <h1 id="entry-title">
            {entry.kind === 'ticket' && <TicketIcon action={ticket ? 'edit' : 'add'} />}
            {title}
          </h1>
          <button type="button" aria-label="Close" disabled={action.pending} onClick={close}>×</button></header>
        {entry.kind === 'range' && <>
          {dateField('start', 'Start Date')}
          {dateField('end', 'End Date')}
          <p>Choose the date range for {entry.week ? 'this week' : 'your learning history'}.</p>
        </>}
        {entry.kind === 'date' && <>
          {dateField('date', 'Learning date')}
          <p>{entry.day ? 'All tickets will move to the new date.' : 'Choose a date to organize learning tickets.'}</p>
        </>}
        {entry.kind === 'ticket' && <>
          <p>{dateLabel(entry.day.date)}</p>
          <label>Ticket name<input {...fieldProps('name')} aria-label="Ticket name" />
            <FieldError field="name" message={touched.name ? errors.name : undefined} />
          </label>
          <label>Learning time (hours)
            <input {...fieldProps('hours')} aria-label="Learning time (hours)" inputMode="decimal" placeholder="1.5" />
            <FieldError field="hours" message={touched.hours ? errors.hours : undefined} />
          </label>
          {!(touched.hours && errors.hours) && <p aria-live="polite">{units
            ? hours(units) + ' = ' + Math.floor(units / 100) + ' h ' + Math.floor(seconds / 60) + ' min'
              + (seconds % 60 ? ' ' + seconds % 60 + ' s' : '')
            : 'Example: 1.5 h = 1 h 30 min'}</p>}
        </>}
        {entry.kind === 'complete-archive' && <p>
          Add <strong>{hours(total(days))}</strong> to Storage and unlock Challenge?
        </p>}
        {deleting && <div>
          {entry.kind === 'delete-ticket'
            ? <p>Delete <strong>{entry.ticket.name} ({hours(entry.ticket.hundredths)})</strong>?</p>
            : <p>Delete {dateLabel(entry.day.date)}{entry.day.tickets.length > 0 &&
            <> and {entry.day.tickets.length} {entry.day.tickets.length === 1 ? 'ticket' : 'tickets'} ({hours(total([entry.day]))})</>}?</p>}
          {entry.day.tickets.length > 0 && <p>{affectsStorage
            ? 'Your Storage balance will be recalculated.'
            : 'Your current Storage balance will not change.'}</p>}
          <p>This cannot be undone.</p>
        </div>}
        {action.error && <p role="alert">{action.error}</p>}
        {action.pending && <p role="status">Saving...</p>}
        <footer>
          {!confirm && <button type="button" className="secondary" disabled={action.pending} onClick={close}>Cancel</button>}
          <button type="submit" disabled={invalid || action.pending} className="week-action">{confirm ? 'Yes'
            : entry.kind === 'ticket' ? (ticket ? 'Save changes' : 'Save ticket')
            : entry.kind === 'date' ? (entry.day ? 'Save date' : 'Create date')
            : entry.create ? (entry.week ? 'Create week' : 'Create Archive') : 'Save changes'}</button>
          {confirm && <button type="button" className="secondary" disabled={action.pending} onClick={close}>No</button>}
        </footer>
      </form>
    </dialog>
  )
}
