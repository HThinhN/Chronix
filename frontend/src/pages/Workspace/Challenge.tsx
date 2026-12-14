import { useState } from 'react'
import EntryDialog, { type Entry } from '../../components/study/EntryDialog'
import StudyDays, { Calendar } from '../../components/study/StudyDays'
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
  const [selected, select] = useState<string>()
  const day = week?.days.find(item => item.date === selected)
  const canEdit = editable && week && !week.closed
  function changeWeek(next: number) {
    select(undefined)
    navigate(next)
  }
  function replaceWeek(next: Week) {
    if (canEdit) update(weeks.map((item, i) => i === index ? next : item))
  }
  const sameYear = week && week.start.slice(0, 4) === week.end.slice(0, 4)
  return <main className="week-preview archive">
    <section className="workspace-panel">
      <h1>Challenge {week && '/ ' + weekLabel(index)} {week && <small>{week.closed ? 'CLOSED' : 'OPEN'}</small>}</h1>
      {week && <div className="record-tools">
        <p className="week-range"><Calendar />{dateLabel(week.start, !sameYear)} – {dateLabel(week.end)}</p>
        {canEdit && !day && <button onClick={() => open({
          kind: 'range', week: true, create: false, start: week.start, end: week.end,
        })}>Edit range</button>}
        <button aria-label="Previous week" disabled={!index} onClick={() => changeWeek(index - 1)}>‹</button>
        <button aria-label="Next week" disabled={index === weeks.length - 1} onClick={() => changeWeek(index + 1)}>›</button>
      </div>}
      {week && week.days.length === 0 && <p>No learning dates yet.</p>}
      {!week && <p>{editable ? 'Challenge unlocked. Create your first week.' : 'No weeks recorded.'}</p>}
      {week && <StudyDays days={week.days} day={day} editable={canEdit} select={select}
        open={open} rangeYear={sameYear ? week.start.slice(0, 4) : undefined} />}
      <dl><div><dt>Current balance</dt><dd>{hours(balance)}</dd></div></dl>
      <button onClick={back}>Back to Archive</button>
      {editable && !week && <button className="week-action" onClick={() =>
        open({ kind: 'range', week: true, create: true, start: '', end: '' })}>New week</button>}
      {editable && entry && <EntryDialog entry={entry} days={week?.days ?? []} affectsStorage close={() => open(null)}
        saveDays={(days, date) => {
          replaceWeek({ ...week, days })
          select(date)
          open(null)
        }} saveRange={(start, end) => {
          if (week) replaceWeek({ ...week, start, end })
          else {
            update([{ start, end, days: [], closed: false }])
            navigate(0)
          }
          open(null)
        }} />}
    </section>
  </main>
}
