import { useAction } from '../../api/useAction'
import type { StudyChange } from '../../api/entries'
import { useState } from 'react'
import EntryDialog, { type Entry } from '../../components/study/EntryDialog'
import StudyDays, { Calendar } from '../../components/study/StudyDays'
import hourglass from '../../assets/images/hourglass.svg'
import { weekNet, total, weekFee, dateLabel, hours, weekLabel, type Week, type CloseOutcome } from '../../types/study'

function WeeklySummary({ balance, week, onClose, after }: {
  balance: number
  week: Week
  after: number
  onClose?: () => void
}) {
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
        <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 5V12H18" /></svg>Balance after closing</dt><dd>{hours(after)}</dd></div>
      </dl>
      {!week.closed && after < 0 && <p className="shortfall" role="status">
        Low Storage. Earn {hours(-after)} more before closing.
      </p>}
      <p>&#9432; {week.closed ? 'Edits recalculate Storage without another fee.' : 'Fee applies only when the week is closed.'}</p>
      {onClose && <button className="week-action" onClick={onClose}>Close week</button>}
    </section>
  )
}

export default function Challenge({ weeks, editable, update, balance, back, logout }: {
  weeks: Week[]
  editable: boolean
  update: (weeks: Week[], index: number, change?: StudyChange) => void | CloseOutcome | Promise<void | CloseOutcome>
  balance: number
  back: () => void
  logout: () => void
}) {
  const [entry, open] = useState<Entry | null>(null)
  const [index, navigate] = useState(weeks.length - 1)
  const week = weeks[index]
  const [selected, select] = useState<string>()
  const day = week?.days.find(item => item.date === selected)
  const canEdit = editable && !!week
  function changeWeek(next: number) {
    select(undefined)
    navigate(next)
  }
  async function replaceWeek(next: Week, change?: StudyChange) {
    if (canEdit) return await update(weeks.map((item, i) => i === index ? next : item), index, change)
  }
  const [result, setResult] = useState<'confirm' | 'done'>()
  const [outcome, setOutcome] = useState<CloseOutcome>()
  const closeAction = useAction()
  const laterNet = weeks.slice(index + 1).reduce((sum, item) => sum + weekNet(item), 0)
  const after = balance - laterNet - (week?.closed ? 0 : weekFee)
  const latest = index === weeks.length - 1
  const canClose = canEdit && latest && !week.closed
  const dismiss = () => { if (!closeAction.pending) { setResult(undefined); setOutcome(undefined) } }
  function closeWeek() {
    if (!canClose || result !== 'confirm') return
    void closeAction.run(async () => {
      const actual = await replaceWeek({ ...week, closed: true })
      setOutcome(actual || { balance: after, status: after < 0 ? 'DEAD' : 'ACTIVE', charged: true })
      select(undefined)
      setResult('done')
    })
  }
  const resultBalance = result === 'done' && outcome ? outcome.balance : after
  const failed = result === 'done' && outcome ? outcome.status === 'DEAD' : after < 0
  const chargedFee = result === 'done' && outcome && !outcome.charged ? 0 : weekFee
  const sameYear = week && week.start.slice(0, 4) === week.end.slice(0, 4)
  const title = result === 'confirm'
    ? (after < 0 ? 'Insufficient Storage' : 'Close week')
    : (failed ? 'Challenge failed' : weekLabel(index) + ' closed')
  return <main className={week ? 'week-preview archive' : 'archive'}>
    <section className="workspace-panel">
      <h1>Challenge {week && '/ ' + weekLabel(index)} {week && <small>{week.closed ? 'CLOSED' : 'OPEN'}</small>}</h1>
      {!editable && <p>View history only</p>}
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
      {editable && !day && latest && (!week || week.closed) && <button className="week-action" onClick={() =>
        open({ kind: 'range', week: true, create: true, start: '', end: '' })}>New week</button>}
      {editable && entry && <EntryDialog entry={entry} days={week?.days ?? []} affectsStorage close={() => open(null)}
        saveDays={async (days, date, change) => {
          await replaceWeek({ ...week, days }, change)
          select(date)
          open(null)
        }} saveRange={async (start, end) => {
          if (entry.kind !== 'range') return
          if (!entry.create) await replaceWeek({ ...week, start, end })
          else {
            if (week && (!latest || !week.closed)) return
            await update([...weeks, { start, end, days: [], closed: false }], weeks.length)
            changeWeek(weeks.length)
          }
          open(null)
        }} />}
    </section>
    {week && <WeeklySummary balance={balance} week={week} after={after}
      onClose={canClose ? () => setResult('confirm') : undefined} />}
    {week && result && <dialog className="entry" data-confirm="true" aria-labelledby="close-title"
      ref={node => {
        if (!node || node.open) return
        node.showModal()
        node.querySelector<HTMLButtonElement>('.secondary')?.focus()
      }} onCancel={event => { if (closeAction.pending) event.preventDefault(); else dismiss() }}>
      <form onSubmit={event => event.preventDefault()}>
        <header><h1 id="close-title">{title}</h1></header>
        {result === 'confirm' && <p>Are you sure to end the week?</p>}
        {failed && result === 'done' && <p className="shortfall">
          Profile DEAD. Insufficient Storage when closing {weekLabel(index)}. History is read-only.
        </p>}
        {after < 0 && result === 'confirm' && <p className="shortfall">Closing now will end your challenge and mark your profile DEAD.
          Choose No to keep learning without a deadline.</p>}
        <p>Learning time <strong>{hours(total(week.days))}</strong></p>
        <p>Previous balance <strong>{hours(resultBalance + chargedFee)}</strong></p>
        <p>Week fee <strong>{hours(-chargedFee)}</strong></p>
        <p>New balance <strong>{hours(resultBalance)}</strong></p>
        {closeAction.error && result === 'confirm' && <p role="alert">{closeAction.error}</p>}
        {closeAction.pending && <p role="status">Closing week...</p>}
        <footer>{result === 'confirm' ? <>
          <button type="button" className="week-action" disabled={closeAction.pending} onClick={closeWeek}>Yes</button>
          <button type="button" className="secondary" disabled={closeAction.pending} autoFocus onClick={dismiss}>No</button>
        </> : failed ? <>
          <button type="button" className="week-action" onClick={dismiss}>View history</button>
          <button type="button" className="secondary" onClick={logout}>Back to login</button>
        </> : <button type="button" className="week-action" onClick={dismiss}>Done</button>}</footer>
      </form>
    </dialog>}
  </main>
}
