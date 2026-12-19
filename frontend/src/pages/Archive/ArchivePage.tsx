import type { StudyChange } from '../../api/entries'
import { useState } from 'react'
import hourglass from '../../assets/images/hourglass.svg'
import StudyDays, { Calendar } from '../../components/study/StudyDays'
import EntryDialog, { type Entry } from '../../components/study/EntryDialog'
import { dateLabel, hours, total, type Archive, type StudyDay } from '../../types/study'
import './Archive.css'

const create: Entry = { kind: 'range', start: '', end: '', create: true }

export default function ArchivePage({ archive, editable, update, goToChallenge, balance }: {
  archive?: Archive
  editable: boolean
  update: (next: Archive, change?: StudyChange) => void | Promise<void>
  goToChallenge: () => void
  balance: number
}) {
  const [selected, select] = useState<string>()
  const [entry, open] = useState<Entry | null>(!archive && editable ? create : null)
  const day = archive?.days.find(item => item.date === selected)
  const units = total(archive?.days ?? [])
  const completed = archive?.completed
  const startYear = archive?.start.slice(0, 4)
  const sameYear = startYear === archive?.end.slice(0, 4)
  async function save(days: StudyDay[], date?: string, change?: StudyChange) {
    if (!archive || !editable) return
    await update({ ...archive, days }, change)
    select(date)
    open(null)
  }

  return <main className="week-preview archive">
    <section className="workspace-panel">
      <h1>Archive{day && ' / ' + dateLabel(day.date, false)} {archive &&
        <small>{completed ? 'COMPLETED' : 'IN PROGRESS'}</small>}</h1>
      {!editable && <p>View history only</p>}
      {archive ? <>
        {!day && <div className="record-tools">
          <p className="week-range"><Calendar />{dateLabel(archive.start, !sameYear)} – {dateLabel(archive.end)}</p>
          {editable && <button onClick={() => open({ kind: 'range', start: archive.start, end: archive.end, create: false })}>Edit range</button>}
        </div>}
        <StudyDays days={archive.days} day={day} editable={editable} select={select} open={open}
          rangeYear={sameYear ? startYear : undefined} />
      </> : <>
        <h2 className="dates-title"><Calendar />Learning dates</h2>
        {editable ? <button className="week-action" onClick={() => open(create)}>Create Archive</button> : <p>No Archive available.</p>}
      </>}
      {editable && entry && <EntryDialog entry={entry} days={archive?.days ?? []} close={() => open(null)}
        affectsStorage={!!completed} saveDays={save} saveRange={async (start, end) => {
          await update({ days: [], completed: false, ...archive, start, end })
          open(null)
        }} />}
    </section>
    <section className="workspace-panel balance">
      <h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 7L12 1L23 7L12 13ZM6 10L1 12L12 18L23 12L18 10M6 15L1 17L12 23L23 17L18 15" /></svg>Storage</h2>
      <div className="balance-total">
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={hourglass + '#still'} />
          <img src={hourglass} alt="" />
        </picture>
        <div><b>{hours(balance)}</b>Current balance</div>
      </div>
      <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V13M12 20V8M20 20V3" /></svg>Archive summary</h3>
      <dl>
        <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 9L12 4L23 9L12 14ZM5 11V17L12 20L19 17V11" /></svg>Learning time</dt><dd>{hours(units)}</dd></div>
        <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17" /></svg>{completed ? 'Archive contribution' : 'Storage after completion'}</dt><dd>{hours(completed ? units : balance + units)}</dd></div>
      </dl>
      {!completed && <div className="archive-lock">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="10" width="16" height="12" rx="2" />
          <path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v3" />
        </svg>
        <div><strong>Challenge locked</strong><p>Complete Archive to unlock Challenge.</p></div>
      </div>}
      {completed ? <button className="week-action" onClick={goToChallenge}>View Challenge →</button>
        : editable && <button className="week-action" disabled={!archive} onClick={() => archive && open({
          kind: 'complete-archive',
          accept: async () => {
            await update({ ...archive, completed: true })
            goToChallenge()
          },
        })}>Complete Archive</button>}
    </section>
  </main>
}
