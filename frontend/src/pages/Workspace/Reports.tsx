import hourglass from '../../assets/images/hourglass.svg'
import { hours } from '../../types/study'
import type { ReportProfile } from '../../utils/reports'
import './Reports.css'

function Hourglass() {
  return <picture>
    <source media="(prefers-reduced-motion: reduce)" srcSet={hourglass + '#still'} />
    <img src={hourglass} alt="" />
  </picture>
}

function Change({ value }: { value: number }) {
  return <strong className={value < 0 ? 'debit' : 'credit'}>
    {value > 0 && '+'}{hours(value)}
  </strong>
}

export function Storage({ profile }: { profile: ReportProfile }) {
  const { opening, credit, challenge, fees } = profile.report
  return <main className="week-preview reports">
    <section className="workspace-panel">
      <h1>Storage history</h1>
      {!profile.archive?.completed && <div className="empty-report">
        <Hourglass /><b>No transactions yet.</b>
        <p>Archive hours count toward Storage once the Archive is complete.</p>
      </div>}
    </section>
    <aside className="workspace-panel balance">
      <h2>Storage</h2>
      <div className="balance-total">
        <Hourglass />
        <div><b className={profile.balance < 0 ? 'debit' : ''}>{hours(profile.balance)}</b>Current balance</div>
      </div>
      <dl>
        {opening !== 0 && <div><dt>Opening balance</dt><dd>{hours(opening)}</dd></div>}
        <div><dt>Archive</dt><dd><Change value={credit} /></dd></div>
        <div><dt>Challenge</dt><dd><Change value={challenge} /></dd></div>
        <div><dt>Total earned</dt><dd>{hours(credit + challenge)}</dd></div>
        <div><dt>Week fees</dt><dd className="debit">{hours(-fees)}</dd></div>
      </dl>
    </aside>
  </main>
}

