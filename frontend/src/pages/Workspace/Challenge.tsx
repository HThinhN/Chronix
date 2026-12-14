import { useState } from 'react'
import EntryDialog, { type Entry } from '../../components/study/EntryDialog'
import { Calendar } from '../../components/study/StudyDays'
import { dateLabel, hours, weekLabel, type Week } from '../../types/study'

export default function Challenge({ weeks, editable, update, balance, back }: {
  weeks: Week[]
  editable: boolean
  update: (weeks: Week[]) => void
  balance: number
  back: () => void
}) {
  const [entry, open] = useState<Entry | null>(null)
  const [index, navigate] = useState(weeks.length - 1)
  const week = weeks[index]
  const sameYear = week && week.start.slice(0, 4) === week.end.slice(0, 4)
  return <main className="week-preview archive">
    <section className="workspace-panel">
      <h1>Challenge {week && '/ ' + weekLabel(index)} {week && <small>{week.closed ? 'CLOSED' : 'OPEN'}</small>}</h1>
      {week && <div className="record-tools">
        <p className="week-range"><Calendar />{dateLabel(week.start, !sameYear)} – {dateLabel(week.end)}</p>
        <button aria-label="Previous week" disabled={!index} onClick={() => navigate(index - 1)}>‹</button>
        <button aria-label="Next week" disabled={index === weeks.length - 1} onClick={() => navigate(index + 1)}>›</button>
      </div>}
      {week && week.days.length === 0 && <p>No learning dates yet.</p>}
      {!week && <p>{editable ? 'Challenge unlocked. Create your first week.' : 'No weeks recorded.'}</p>}
      <dl><div><dt>Current balance</dt><dd>{hours(balance)}</dd></div></dl>
      <button onClick={back}>Back to Archive</button>
      {editable && !week && <button className="week-action" onClick={() =>
        open({ kind: 'range', week: true, create: true, start: '', end: '' })}>New week</button>}
      {editable && entry && <EntryDialog entry={entry} days={[]} affectsStorage close={() => open(null)}
        saveDays={() => {}} saveRange={(start, end) => {
          if (!week) {
            update([{ start, end, days: [], closed: false }])
            navigate(0)
          }
          open(null)
        }} />}
    </section>
  </main>
}
