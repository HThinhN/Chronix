import { weekLabel, weekNet, sampleArchive, total, type Week, type Archive } from './types/study'
import { useState } from 'react'
import { readProfiles } from './utils/readProfiles'
import Header from './components/layout/Header/Header'
import FirstLaunch from './pages/FirstLaunch/FirstLaunch'
import Register from './pages/Register/Register'
import Login from './pages/Login/Login'
import { demoProfile, previousProfiles } from './mocks/profiles'
import type { ProfileSummary } from './types/profile'
import Workspace from './pages/Workspace/Workspace'
import './App.css'

const demo = new URLSearchParams(window.location.search).get('demo')

type Screen = 'welcome' | 'register' | 'login' | 'workspace' | 'profile'
const archiveDemo = demo === 'archive' || demo === 'create-archive'
const hasDemo = archiveDemo || demo === 'menu' || demo === 'login' || demo === 'profile'
const key = 'chronix.v2.' + (archiveDemo ? demo : hasDemo ? 'preview' : 'local')

function loadProfiles(): ProfileSummary[] | null {
  try {
    const saved = readProfiles(key)
    if (saved) return saved.map(withDemoWeeks)
  } catch {
    // Never replace unreadable history with a fresh set of profiles.
    return null
  }
  function withHistory(profile: ProfileSummary) {
    const archive = sampleArchive(true)
    const minutes = total(archive.days) * 60 / 100
    return { ...profile, archive, balanceMinutes: (profile.balanceMinutes ?? 0) - minutes,
      learningMinutes: profile.learningMinutes - minutes }
  }
  const history = previousProfiles.map(withHistory)
  if (!hasDemo) return history
  const profile = archiveDemo
    ? { ...demoProfile, id: 'archive-demo', week: undefined, balanceMinutes: 0,
        learningMinutes: 0, activeDays: 0, archive: demo === 'archive' ? sampleArchive(false) : undefined }
    : withHistory(demoProfile)
  return [withDemoWeeks(profile), ...history]
}

// Convert the old preview totals into editable sample weeks once.
function withDemoWeeks(profile: ProfileSummary): ProfileSummary {
  if (profile.id !== demoProfile.id || profile.weeks || !profile.archive?.completed) return profile
  const weeks = ['2026-11-23', '2026-11-30', '2026-12-07'].map((start, i) => ({
    start, end: ['2026-11-29', '2026-12-06', '2026-12-13'][i], closed: i < 2,
    days: (i < 2 ? [[1000]] : [[150, 100], [200], [100], [150, 150], [150, 100], [50]])
      .map((row, j) => ({
        date: j ? '2026-12-' + String(7 + j).padStart(2, '0') : start,
        tickets: row.map((hundredths, k) => ({
          id: String(k), name: k ? 'SQL Practice' : 'TECHR-' + (24 + j), hundredths,
        })),
      })),
  }))
  const learned = weeks.reduce((sum, week) => sum + total(week.days), 0)
  const net = weeks.reduce((sum, week) => sum + weekNet(week), 0)
  return { ...profile, weeks, learningMinutes: profile.learningMinutes - learned * 60 / 100,
    balanceMinutes: (profile.balanceMinutes ?? 0) - net * 60 / 100 }
}

function summary(profile: ProfileSummary) {
  if (!profile.archive) return profile
  const weeks = profile.weeks ?? []
  const archive = total(profile.archive.days)
  const learned = weeks.reduce((sum, week) => sum + total(week.days), archive)
  const balance = weeks.reduce((sum, week) => sum + weekNet(week),
    Math.round((profile.balanceMinutes ?? 0) * 100 / 60) + (profile.archive.completed ? archive : 0))
  return {
    ...profile, balance,
    activeDays: profile.activeDays || new Set([profile.archive, ...weeks].flatMap(period =>
      period.days.filter(day => day.tickets.length).map(day => day.date))).size,
    learningMinutes: profile.learningMinutes + learned * 60 / 100,
    week: weeks.length ? weekLabel(weeks.length - 1) : profile.week,
    balanceMinutes: balance * 60 / 100,
  }
}

function App() {
  const [initial, retry] = useState(loadProfiles)
  if (!initial) return <div className="app workspace">
    <Header />
    <main>
      <section className="workspace-panel" role="alert">
        <h1>Unable to load profiles</h1>
        <p>Your saved data has not been changed. Check browser storage access and try again.</p>
        <button onClick={() => retry(loadProfiles())}>Try again</button>
      </section>
    </main>
  </div>
  return <ProfileSession initial={initial} />
}

function ProfileSession({ initial }: { initial: ProfileSummary[] }) {
  const [records, setRecords] = useState(initial)
  const profiles = records.map(summary)
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    records.find(profile => profile.status === 'ACTIVE')?.id ??
    records.find(profile => !previousProfiles.some(mock => mock.id === profile.id))?.id ?? null)
  const [screen, setScreen] = useState<Screen>(!selectedId ? 'welcome'
    : demo === 'profile' ? 'profile' : archiveDemo || demo === 'menu' ? 'workspace' : 'login')
  const selected = profiles.find(profile => profile.id === selectedId)

  function persist(next: ProfileSummary[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      window.alert('Browser storage unavailable. Changes will only last until reload.')
    }
    setRecords(next)
  }

  function updateArchive(archive: Archive) {
    if (selected?.status !== 'ACTIVE') return
    persist(records.map(record => record.id === selected.id ? { ...record, archive } : record))
  }
  function updateWeeks(weeks: Week[]) {
    if (selected?.status !== 'ACTIVE' || !selected.archive?.completed) return
    persist(records.map(record => {
      if (record.id !== selected.id) return record
      const next = { ...record, weeks }
      const last = weeks.length - 1
      const closing = record.weeks?.[last]?.closed === false && weeks[last].closed
      if (closing && (summary(next).balance ?? 0) < 0) return { ...next, status: 'DEAD' }
      return next
    }))
  }

  const canRegister = !profiles.some(profile => profile.status === 'ACTIVE')

  function deleteProfile() {
    if (selected?.status !== 'ACTIVE') return
    const deletedOn = new Date().toLocaleDateString('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: 'short', year: 'numeric',
    })
    persist(records.map(profile => profile.id === selected.id
      ? { ...profile, status: 'DELETED', deletedOn }
      : profile))
    setScreen('login')
  }

  if (selected && (screen === 'workspace' || screen === 'profile')) {
    return (
      <div className="app">
        <Workspace key={selected.id} onWeeks={updateWeeks} onArchive={updateArchive} profile={selected} openProfile={screen === 'profile'}
          onLogout={() => setScreen('login')} onDelete={deleteProfile} />
      </div>
    )
  }

  return (
    <div className="app">
      <Header />
      {screen === 'register' && canRegister ? (
        <Register history={profiles}
          onCancel={() => setScreen(selected ? 'login' : 'welcome')}
          onCreate={profile => {
            persist([{ ...profile, activeDays: 0, learningMinutes: 0, balanceMinutes: 0 }, ...records])
            setSelectedId(profile.id)
            setScreen('login')
          }}
        />
      ) : selected ? (
        <Login profiles={profiles} selected={selected} canRegister={canRegister}
          onRegister={() => setScreen('register')} onSelect={setSelectedId}
          onLogin={() => setScreen('workspace')} />
      ) : (
        <FirstLaunch onCreateProfile={() => setScreen('register')} />
      )}
    </div>
  )
}

export default App
