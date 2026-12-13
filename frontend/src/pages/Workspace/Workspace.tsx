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
  ['07 Dec', 2, 2.5], ['08 Dec', 3, 3], ['09 Dec', 1, 1],
  ['10 Dec', 2, 2], ['11 Dec', 2, 2.5], ['12 Dec', 1, 0.5],
] as const

function WeekPreview() {
  return (
    <>
      <h1>Challenge / Week 03 <small>OPEN</small></h1>
      <p>07 Dec – 13 Dec 2026</p>
      <h2>Learning dates</h2>
      <ul className="study-dates">
        {dates.map(([date, count, hours]) => (
          <li key={date}>
            <i aria-hidden="true" />
            <div><b>{date}</b><span>{count} ticket{count > 1 ? 's' : ''} · {hours.toFixed(1)} h</span></div>
          </li>
        ))}
      </ul>
      <button disabled>＋ Add date</button>
      <button className="close-week" disabled>Close week →</button>
    </>
  )
}

function BalancePreview() {
  return (
    <section className="workspace-panel balance">
      <h2>Storage</h2>
      <div className="balance-total">
        <svg viewBox="0 0 130 130" aria-hidden="true">
          <ellipse cx="65" cy="66" rx="63" ry="25" transform="rotate(22 65 66)" />
          <ellipse cx="65" cy="66" rx="63" ry="25" transform="rotate(-28 65 66)" />
          <path d="M34 16H96C96 43 72 50 69 65C72 80 96 87 96 114H34C34 87 58 80 61 65C58 50 34 43 34 16Z" />
          <path className="sand" d="M45 37H85L65 62ZM40 109L65 87L90 109Z" />
        </svg>
        <div><b>21.5 h</b>Current balance</div>
      </div>
      <h3>Weekly summary</h3>
      <dl>
        <div><dt>Learning time</dt><dd>11.5 h</dd></div>
        <div><dt>Week fee</dt><dd>−10.0 h</dd></div>
        <div><dt>Balance after closing</dt><dd>11.5 h</dd></div>
      </dl>
      <p>ⓘ Fee applies only when the week is closed.</p>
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
            <section className="workspace-panel"><WeekPreview /></section>
          ) : section === 'Storage' && demo ? null : (
            <section className="workspace-panel">
              <h1>{section}</h1>
              <Identity profile={profile} />
              {profile.status !== 'ACTIVE' && <p>View history only</p>}
              {section === 'Statistics' ? (
                <dl>
                  <div><dt>Active days</dt><dd>{profile.activeDays}</dd></div>
                  <div><dt>Total learning time</dt><dd>{(profile.learningMinutes / 60).toFixed(1)} h</dd></div>
                </dl>
              ) : <p>No {section.toLowerCase()} data available in this preview.</p>}
            </section>
          )}
          {(showWeek || (demo && section === 'Storage')) && <BalancePreview />}
        </main>
      )}
    </div>
  )
}
