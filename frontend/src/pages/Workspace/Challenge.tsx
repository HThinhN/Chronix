import { useState } from 'react'
import EntryDialog, { type Entry } from '../../components/study/EntryDialog'
import { hours, weekLabel, type Week } from '../../types/study'

export default function Challenge({ weeks, editable, update, balance, back }: {
  weeks: Week[]
  editable: boolean
  update: (weeks: Week[]) => void
  balance: number
  back: () => void
}) {
  const [entry, open] = useState<Entry | null>(null)
  const index = weeks.length - 1
  const week = weeks[index]
  return <main className="week-preview archive">
    <section className="workspace-panel">
      <h1>Challenge {week && '/ ' + weekLabel(index)}</h1>
      {!week && <p>{editable ? 'Challenge unlocked. Create your first week.' : 'No weeks recorded.'}</p>}
      <dl><div><dt>Current balance</dt><dd>{hours(balance)}</dd></div></dl>
      <button onClick={back}>Back to Archive</button>
      {editable && !week && <button className="week-action" onClick={() =>
        open({ kind: 'range', week: true, create: true, start: '', end: '' })}>New week</button>}
      {editable && entry && <EntryDialog entry={entry} days={[]} affectsStorage close={() => open(null)}
        saveDays={() => {}} saveRange={(start, end) => {
          if (!week) update([{ start, end, days: [], closed: false }])
          open(null)
        }} />}
    </section>
  </main>
}
