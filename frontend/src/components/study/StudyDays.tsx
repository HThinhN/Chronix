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
        <button onClick={() => open({ kind: 'delete-date', day })}>Delete date</button>
      </>}
    </div>
    <div className="day-heading"><Calendar /><div><h2>{dateLabel(day.date)}</h2><p>{summary(day)}</p></div></div>
    {!day.tickets.length ? <div className="empty-day">
      <svg viewBox="0 0 120 88" fill="none" stroke="currentColor" aria-hidden="true">
        <ellipse cx="60" cy="48" rx="54" ry="16" transform="rotate(-14 60 48)" opacity=".55" />
        <g strokeWidth="1.7" strokeLinejoin="round">
          <rect x="35" y="16" width="50" height="63" rx="6" fill="#082847" fillOpacity=".75" />
          <path d="M48 21V12H54A6 6 0 0 1 66 12H72V21Z" fill="#075067" />
          {[33, 47, 61].map(y => <g key={y}>
            <rect x="44" y={y} width="6" height="6" rx="1" />
            <path d={`M56 ${y + 3}H76`} />
          </g>)}
        </g>
      </svg>
      <h2>No tickets yet</h2>
      {editable && <>
        <p>Add a ticket to record your learning time.</p>
        <button className="week-action" onClick={add}>+ Add ticket</button>
      </>}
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
    {editable && day.tickets.length > 0 && <button className="week-action" onClick={add}>+ Add ticket</button>}
  </>
}
