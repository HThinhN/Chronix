import { sampleArchive, total, type Archive } from './types/study'
import { useState } from 'react'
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

function loadProfiles(): ProfileSummary[] {
  try {
    const saved = localStorage.getItem(key)
    if (saved) return JSON.parse(saved)
  } catch {
    // Keep the preview usable when the browser blocks local storage.
    console.warn('Could not load local profiles.')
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
  return [profile, ...history]
}

// Base totals exclude the Archive. Derive its contribution once on every render.
function summary(profile: ProfileSummary) {
  if (!profile.archive) return profile
  const minutes = total(profile.archive.days) * 60 / 100
  return {
    ...profile, learningMinutes: profile.learningMinutes + minutes,
    balanceMinutes: (profile.balanceMinutes ?? 0) + (profile.archive.completed ? minutes : 0),
  }
}

function App() {
  const [records, setRecords] = useState(loadProfiles)
  const profiles = records.map(summary)
  const [selectedId, setSelectedId] = useState<string | null>(hasDemo || records.length > previousProfiles.length ? records[0].id : null)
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
        <Workspace key={selected.id} onArchive={updateArchive} profile={selected} openProfile={screen === 'profile'}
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
