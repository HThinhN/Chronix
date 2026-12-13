import { formatHours } from '../../utils/formatHours'
import hourglass from '../../assets/images/hourglass.svg'
import { useState } from 'react'
import Profile from '../Profile/Profile'
import Header from '../../components/layout/Header/Header'
import ProfileMenu, { Identity } from '../../components/layout/ProfileMenu/ProfileMenu'
import { demoProfile } from '../../mocks/profiles'
import type { ProfileSummary } from '../../types/profile'
import './Workspace.css'

const sections = ['Archive', 'Challenge', 'Storage', 'Statistics'] as const
type Section = typeof sections[number] | 'Profile'

const dates = [
  ['07 Dec', 2, 2.5], ['08 Dec', 1, 2], ['09 Dec', 1, 1],
  ['10 Dec', 2, 3], ['11 Dec', 2, 2.5], ['12 Dec', 1, 0.5],
] as const

function Calendar() {
  return (
    <svg className="calendar" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="5" width="20" height="17" rx="2" />
      <path d="M7 2V7M17 2V7M2 10H22" />
    </svg>
  )
}

function WeekPreview() {
  return (
    <>
      <h1>Challenge / {demoProfile.week} <small>OPEN</small></h1>
      <p className="week-range"><Calendar />07 Dec &ndash; 13 Dec 2026</p>
      <h2 className="dates-title"><Calendar />Learning dates</h2>
      <ul className="study-dates">
        {dates.map(([date, count, hours]) => (
          <li key={date} aria-current={date === '11 Dec' ? 'date' : undefined}>
            <i><Calendar /></i>
            <div><b>{date}</b><span>{count} ticket{count > 1 ? 's' : ''} · {hours.toFixed(1)} h</span></div>
          </li>
        ))}
        <li className="add-slot">
          <button disabled><span aria-hidden="true">+</span>Add date</button>
        </li>
      </ul>
      <button className="week-action" disabled>+ &nbsp; Add date</button>
    </>
  )
}

function BalancePreview({ minutes }: { minutes: number }) {
  return (
    <section className="workspace-panel balance">
      <h2>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M1 7L12 1L23 7L12 13ZM6 10L1 12L12 18L23 12L18 10M6 15L1 17L12 23L23 17L18 15" />
        </svg>
        Storage
      </h2>
      <div className="balance-total">
        <img src={hourglass} alt="" />
        <div><b>{formatHours(minutes)}</b>Current balance</div>
      </div>
      <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V13M12 20V8M20 20V3" /></svg>Weekly summary</h3>
      <dl>
        <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 9L12 4L23 9L12 14ZM5 11V17L12 20L19 17V11" /></svg>Learning time</dt><dd>11.5 h</dd></div>
        <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17" /></svg>Week fee</dt><dd>−10.0 h</dd></div>
        <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 5V12H18" /></svg>Balance after closing</dt><dd>11.5 h</dd></div>
      </dl>
      <p>ⓘ Fee applies only when the week is closed.</p>
      <button className="week-action" disabled>Close week &nbsp; &rarr;</button>
    </section>
  )
}

export default function Workspace({ profile, openProfile, onDelete, onLogout }: {
  openProfile: boolean
  onDelete: () => void
  profile: ProfileSummary
  onLogout: () => void
}) {
  const demo = profile.id === demoProfile.id
  const home = demo ? 'Challenge' : 'Statistics'
  const [section, setSection] = useState<Section>(openProfile ? 'Profile' : home)
  const [previous, setPrevious] = useState<Section>(home)
  const showWeek = demo && section === 'Challenge'
  return (
    <div className="workspace">
      <Header>
        <nav aria-label="Study">
          {sections.map(item => (
            <button key={item} aria-current={(section === 'Profile' ? previous : section) === item ? 'page' : undefined}
              onClick={() => setSection(item)}>{item}</button>
          ))}
        </nav>
        <ProfileMenu profile={profile} onLogout={onLogout} onProfile={() => {
          if (section !== 'Profile') setPrevious(section)
          setSection('Profile')
        }} />
      </Header>
      {section === 'Profile' ? (
        <Profile profile={profile} onBack={() => setSection(previous)} onDelete={onDelete} />
      ) : (
        <main className={showWeek ? 'week-preview' : ''}>
          {showWeek ? (
            <section className="workspace-panel">
              {profile.status !== 'ACTIVE' && <p>View history only</p>}
              <WeekPreview />
            </section>
          ) : section === 'Storage' && demo ? null : (
            <section className="workspace-panel">
              <h1>{section}</h1>
              <Identity profile={profile} />
              {profile.status !== 'ACTIVE' && <p>View history only</p>}
              {section === 'Statistics' ? (
                <dl>
                  <div><dt>Active days</dt><dd>{profile.activeDays}</dd></div>
                  <div><dt>Total learning time</dt><dd>{formatHours(profile.learningMinutes)}</dd></div>
                </dl>
              ) : <p>No {section.toLowerCase()} data available in this preview.</p>}
            </section>
          )}
          {demo && (showWeek || section === 'Storage') && profile.balanceMinutes != null && (
            <BalancePreview minutes={profile.balanceMinutes} />
          )}
        </main>
      )}
    </div>
  )
}
