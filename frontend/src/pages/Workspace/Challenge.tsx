import { useState } from 'react'
import EntryDialog, { type Entry } from '../../components/study/EntryDialog'
import StudyDays, { Calendar } from '../../components/study/StudyDays'
import hourglass from '../../assets/images/hourglass.svg'
import { total, weekFee, dateLabel, hours, weekLabel, type Week } from '../../types/study'

function WeeklySummary({ balance, week }: { balance: number, week: Week }) {
  return (
    <section className="workspace-panel balance">
      <h2>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M1 7L12 1L23 7L12 13ZM6 10L1 12L12 18L23 12L18 10M6 15L1 17L12 23L23 17L18 15" />
        </svg>
        Storage
      </h2>
      <div className="balance-total">
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={hourglass + '#still'} />
          <img src={hourglass} alt="" />
        </picture>
        <div><b>{hours(balance)}</b>Current balance</div>
      </div>
      <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V13M12 20V8M20 20V3" /></svg>Weekly summary</h3>
      <dl>
        <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 9L12 4L23 9L12 14ZM5 11V17L12 20L19 17V11" /></svg>Learning time</dt><dd>{hours(total(week.days))}</dd></div>
        <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17" /></svg>Week fee</dt><dd>{hours(-weekFee)}</dd></div>
        <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 5V12H18" /></svg>Balance after closing</dt><dd>{hours(balance - weekFee)}</dd></div>
      </dl>
      <p>&#9432; Fee applies only when the week is closed.</p>
      <button className="week-action" disabled>Close week</button>
    </section>
  )
}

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
      {!week && <dl><div><dt>Current balance</dt><dd>{hours(balance)}</dd></div></dl>}
      {!week && <button onClick={back}>Back to Archive</button>}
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
    {week && <WeeklySummary balance={balance} week={week} />}
  </main>
}
