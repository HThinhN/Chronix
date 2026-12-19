import { useState } from 'react'
import hourglass from '../../assets/images/hourglass.svg'
import { dateLabel, hours } from '../../types/study'
import type { ProfileSummary } from '../../types/profile'
import type { ReportProfile } from '../../utils/reports'
import Ranking from '../Login/Ranking'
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

function Storage({ profile }: { profile: ReportProfile }) {
  const { opening, credit, challenge, weekly, fees } = profile.report
  const rows = [
    ...(opening ? [{ label: 'Opening balance', earned: opening, fee: 0, net: opening, balance: opening }] : []),
    ...(profile.archive?.completed ? [{ label: 'Archive', earned: credit, fee: 0, net: credit, balance: opening + credit }] : []),
    ...weekly.map(row => ({ ...row, label: row.label + (row.closed ? ' (Closed)' : ' (Open)') })),
  ]
  return <main className="week-preview reports">
    <section className="workspace-panel">
      <h1>Storage history</h1>
      <div className="report-scroll">
        <table aria-label="Storage history">
          <thead><tr><th>Period</th><th>Earned</th><th>Fee</th><th>Net change</th><th>Balance</th></tr></thead>
          <tbody>{rows.toReversed().map(row => <tr key={row.label}>
            <th scope="row">{row.label}</th><td>{hours(row.earned)}</td>
            <td className="debit">{row.fee ? hours(-row.fee) : '-'}</td>
            <td><Change value={row.net} /></td><td>{hours(row.balance)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {profile.storageHistory !== undefined && profile.storageHistory.length > 0 && <>
        <h2>Transactions</h2>
        <div className="report-scroll">
          <table aria-label="Storage transactions">
            <thead><tr><th>Recorded at (Vietnam)</th><th>Transaction</th><th>Change</th></tr></thead>
            <tbody>{profile.storageHistory.map(row => <tr key={row.id}>
              <td>{new Date(row.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' })}</td>
              <th scope="row">{row.label}</th><td><Change value={row.amount} /></td>
            </tr>)}</tbody>
          </table>
        </div>
      </>}
      {!rows.length && !profile.storageHistory?.length && <div className="empty-report">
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

const views = ['Daily', 'Weekly', 'Ranking'] as const

function Statistics({ profile, profiles }: { profile: ReportProfile, profiles: ProfileSummary[] }) {
  const [view, setView] = useState<typeof views[number]>('Daily')
  const r = profile.report
  const metrics = [
    ['Total learning time', hours(r.learned)], ['Active days', profile.activeDays],
    ['Total tickets', r.tickets], ['Daily average', hours(r.dailyAverage)],
    ['Total weeks', r.weekly.length], ['Closed weeks', r.closed],
    ['Weekly average', hours(r.weeklyAverage)],
  ]
  return <main className="reports">
    <section className="workspace-panel">
      <h1>Statistics</h1>
      <dl className="metrics">{metrics.map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p>Daily averages count days with tickets. Weekly averages count closed Challenge weeks only.</p>
      {r.partial && <p>Includes earlier totals. Ticket and week counts reflect available records only.</p>}
    </section>
    <section className="workspace-panel">
      <div className="report-switch" role="group" aria-label="Report">
        {views.map(item => <button key={item} aria-pressed={item === view}
          onClick={() => setView(item)}>{item}</button>)}
      </div>
      {view === 'Ranking' ? <div className="statistics">
        <Ranking profiles={profiles} selected={profile} />
      </div> : view === 'Daily' ? (
        r.daily.length ? <div className="report-scroll">
          <table aria-label="Daily report">
            <thead><tr><th>Date</th><th>Tickets</th><th>Learning time</th></tr></thead>
            <tbody>{r.daily.map(day => <tr key={day.date}>
              <th scope="row">{dateLabel(day.date)}</th><td>{day.count}</td><td>{hours(day.earned)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p>No tickets recorded yet.</p>
      ) : (
        r.weekly.length ? <div className="report-scroll">
          <table aria-label="Weekly report">
            <thead><tr><th>Week</th><th>Learning time</th><th>Fee</th><th>Net change</th><th>Status</th></tr></thead>
            <tbody>{r.weekly.toReversed().map(row => <tr key={row.label}>
              <th scope="row">{row.label}<br /><span>{dateLabel(row.start)} &ndash; {dateLabel(row.end)}</span></th>
              <td>{hours(row.earned)}</td><td className="debit">{row.fee ? hours(-row.fee) : '-'}</td>
              <td><Change value={row.net} /></td><td>{row.closed ? 'Closed' : 'Open'}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p>No Challenge weeks yet.</p>
      )}
    </section>
  </main>
}

export default function Reports({ section, profile, profiles }: {
  section: 'Storage' | 'Statistics'
  profile: ReportProfile
  profiles: ProfileSummary[]
}) {
  return <>
    {profile.status !== 'ACTIVE' && <div className="report-notice" role="status">
      {profile.status === 'DEAD' ? 'Challenge failed.' : 'Profile deleted.'} Read-only mode.
    </div>}
    {section === 'Storage' ? <Storage profile={profile} /> : <Statistics profile={profile} profiles={profiles} />}
  </>
}
