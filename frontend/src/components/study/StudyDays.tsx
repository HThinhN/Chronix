import { dateLabel, hours, total, type StudyDay } from '../../types/study'
import type { Entry } from './EntryDialog'

export function Calendar() {
  return <svg className="calendar" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="5" width="20" height="17" rx="2" />
    <path d="M7 2V7M17 2V7M2 10H22" />
  </svg>
}

function summary(day: StudyDay) {
  const count = day.tickets.length
  return <>{count} {count === 1 ? 'ticket' : 'tickets'} &bull; <strong>{hours(total([day]))}</strong></>
}

export default function StudyDays({ days, day, editable, select, open, save, rangeYear }: {
  rangeYear?: string
  days: StudyDay[]
  day?: StudyDay
  editable: boolean
  select: (date?: string) => void
  open: (entry: Entry) => void
  save: (days: StudyDay[], date?: string) => void
}) {
  if (!day) return <>
    <h2 className="dates-title"><Calendar />Learning dates</h2>
    <ul className="study-dates records day-list">
      {days.map(item => <li key={item.date}>
        <button className="day-card" onClick={() => select(item.date)}>
          <i><Calendar /></i>
          <div>
            <b>{dateLabel(item.date, item.date.slice(0, 4) !== rangeYear)}</b>
            <span>{summary(item)}</span>
          </div>
        </button>
      </li>)}
      {editable && <li className="add-slot"><button onClick={() => open({ kind: 'date' })}>
        <span aria-hidden="true">+</span>Add date</button></li>}
    </ul>
    {editable && <button className="week-action" onClick={() => open({ kind: 'date' })}>+ Add date</button>}
  </>

  const add = () => open({ kind: 'ticket', day })
  return <>
    <div className="record-tools">
      <button onClick={() => select()}>← Learning dates</button>
      {editable && <>
        <button onClick={() => open({ kind: 'date', day })}>Edit date</button>
        <button onClick={() => open({
          kind: 'confirm', title: 'Delete date',
          message: 'Delete ' + dateLabel(day.date) + ' and all its tickets? This cannot be undone.',
          accept: () => save(days.filter(d => d !== day)),
        })}>Delete date</button>
      </>}
    </div>
    <div><h2 className="dates-title"><Calendar />{dateLabel(day.date)}</h2><p>{summary(day)}</p></div>
    {!day.tickets.length ? <div className="empty-day">
      <Calendar /><h2>No tickets yet</h2>
      {editable && <p>Add a ticket to record your learning time.</p>}
    </div> : <ul className="study-dates records tickets">
      {day.tickets.map(ticket => <li key={ticket.id}>
        <svg viewBox="0 0 36 24" aria-hidden="true">
          <path d="M2 2H34V8A4 4 0 0 0 34 16V22H2V16A4 4 0 0 0 2 8ZM25 2V6M25 9V14M25 17V22" />
        </svg>
        <b>{ticket.name}</b><strong>{hours(ticket.hundredths)}</strong>
        {editable && <footer>
          <button onClick={() => open({ kind: 'ticket', day, ticket })}>Edit</button>
          <button onClick={() => open({
            kind: 'confirm', title: 'Delete ticket', message: 'Delete “' + ticket.name + '” (' + hours(ticket.hundredths) + ')?',
            accept: () => save(days.map(d => d === day
              ? { ...d, tickets: d.tickets.filter(t => t !== ticket) } : d), day.date),
          })}>Delete</button>
        </footer>}
      </li>)}
      {editable && <li className="add-slot"><button onClick={add}>
        <span aria-hidden="true">+</span>Add ticket</button></li>}
    </ul>}
    {editable && <button className="week-action" onClick={add}>+ Add ticket</button>}
  </>
}
