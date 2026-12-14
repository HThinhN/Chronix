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

export function Storage({ profile }: { profile: ReportProfile }) {
  return <main className="reports"><section className="workspace-panel">
    <h1>Storage history</h1>
    <p>Current balance: {hours(profile.balance)}</p>
    {!profile.archive?.completed && <div className="empty-report">
      <Hourglass /><b>No transactions yet.</b>
      <p>Archive hours count toward Storage once the Archive is complete.</p>
    </div>}
  </section></main>
}
