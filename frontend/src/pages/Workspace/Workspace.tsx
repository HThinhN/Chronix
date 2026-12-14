import ArchivePage from '../Archive/ArchivePage'
import Challenge from './Challenge'
import { hours, weekNet, weekLabel, type Week, type Archive } from '../../types/study'
import { formatHours } from '../../utils/formatHours'
import { useState } from 'react'
import Profile from '../Profile/Profile'
import Header from '../../components/layout/Header/Header'
import ProfileMenu, { Identity } from '../../components/layout/ProfileMenu/ProfileMenu'
import type { ProfileSummary } from '../../types/profile'
import './Workspace.css'

const sections = ['Archive', 'Challenge', 'Storage', 'Statistics'] as const
type Section = typeof sections[number] | 'Profile'

export default function Workspace({ profile, onWeeks, onArchive, openProfile, onDelete, onLogout }: {
  onWeeks: (weeks: Week[]) => void
  onArchive: (archive: Archive) => void
  openProfile: boolean
  onDelete: () => void
  profile: ProfileSummary
  onLogout: () => void
}) {
  const home = profile.archive?.completed && (profile.status === 'ACTIVE' || profile.weeks?.length)
    ? 'Challenge' : 'Archive'
  const [section, setSection] = useState<Section>(openProfile ? 'Profile' : home)
  const [previous, setPrevious] = useState<Section>(home)
  const locked = !profile.archive?.completed
  const balance = profile.balance ?? Math.round((profile.balanceMinutes ?? 0) * 100 / 60)
  return (
    <div className="workspace">
      <Header>
        <nav aria-label="Study">
          {sections.map(item => (
            <button disabled={item === 'Challenge' && locked} key={item} aria-current={(section === 'Profile' ? previous : section) === item ? 'page' : undefined}
              onClick={() => setSection(item)}>{item === 'Challenge' && locked && <span aria-hidden="true"><svg className="nav-lock" viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="12" rx="2" /><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v3" /></svg></span>}{item}</button>
          ))}
        </nav>
        <ProfileMenu profile={profile} onLogout={onLogout} onProfile={() => {
          if (section !== 'Profile') setPrevious(section)
          setSection('Profile')
        }} />
      </Header>
      {section === 'Profile' ? (
        <Profile profile={profile} onBack={() => setSection(previous)} onDelete={onDelete} />
      ) : section === 'Archive' ? (
        <ArchivePage archive={profile.archive} editable={profile.status === 'ACTIVE'} update={onArchive}
          balance={balance}
          goToChallenge={() => setSection('Challenge')} />
      ) : section === 'Challenge' ? (
        <Challenge logout={onLogout} weeks={profile.weeks ?? []} editable={profile.status === 'ACTIVE'}
          update={onWeeks} balance={balance} back={() => setSection('Archive')} />
      ) : (
        <main>
            <section className="workspace-panel">
              <h1>{section}</h1>
              <Identity profile={profile} />
              {profile.status !== 'ACTIVE' && <p>View history only</p>}
              {section === 'Storage' ? (
                <>
                  <dl><div><dt>Current balance</dt><dd>{hours(balance)}</dd></div></dl>
                  {!!profile.weeks?.length && <>
                    <h2>Weekly changes</h2>
                    <dl>{profile.weeks.map((week, index) => <div key={index}>
                      <dt>{weekLabel(index)} / {week.closed ? 'Closed' : 'Open'}</dt>
                      <dd>{hours(weekNet(week))}</dd>
                    </div>)}</dl>
                  </>}
                </>
              ) : (
                <dl>
                  <div><dt>Active days</dt><dd>{profile.activeDays}</dd></div>
                  <div><dt>Total learning time</dt><dd>{formatHours(profile.learningMinutes)}</dd></div>
                </dl>
              )}
            </section>
        </main>
      )}
    </div>
  )
}
