import type { StudyChange } from '../../api/entries'
import ArchivePage from '../Archive/ArchivePage'
import Challenge from './Challenge'
import { type Week, type Archive, type CloseOutcome } from '../../types/study'
import Reports from './Reports'
import type { ReportProfile } from '../../utils/reports'
import { useState } from 'react'
import Profile from '../Profile/Profile'
import Header from '../../components/layout/Header/Header'
import ProfileMenu from '../../components/layout/ProfileMenu/ProfileMenu'
import type { ProfileSummary } from '../../types/profile'
import './Workspace.css'

const sections = ['Archive', 'Challenge', 'Storage', 'Statistics'] as const
type Section = typeof sections[number] | 'Profile'

export default function Workspace({ profiles, profile, onWeeks, onArchive, openProfile, onDelete, onPermanentDelete, onLogout, persistedPortal = false }: {
  onWeeks: (weeks: Week[], index: number, change?: StudyChange) => void | CloseOutcome | Promise<void | CloseOutcome>
  onArchive: (archive: Archive, change?: StudyChange) => void | Promise<void>
  persistedPortal?: boolean
  openProfile: boolean
  onDelete: () => void | Promise<void>
  onPermanentDelete: () => void | Promise<void>
  profiles: ProfileSummary[]
  profile: ReportProfile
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
        <Profile key={profile.id} profile={profile} persistedPortal={persistedPortal} onBack={() => setSection(previous)} onDelete={onDelete} onPermanentDelete={onPermanentDelete} />
      ) : section === 'Archive' ? (
        <ArchivePage archive={profile.archive} editable={profile.status === 'ACTIVE'} update={onArchive}
          balance={balance}
          goToChallenge={() => setSection('Challenge')} />
      ) : section === 'Challenge' ? (
        <Challenge logout={onLogout} weeks={profile.weeks ?? []} editable={profile.status === 'ACTIVE'}
          update={onWeeks} balance={balance} back={() => setSection('Archive')} />
      ) : (
        <Reports section={section} profile={profile} profiles={profiles} />
      )}
    </div>
  )
}
