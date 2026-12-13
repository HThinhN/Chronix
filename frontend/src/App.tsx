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
const initialScreen: Screen = demo === 'menu' ? 'workspace'
  : demo === 'profile' || demo === 'login' ? demo : 'welcome'
const hasDemo = initialScreen !== 'welcome'

function App() {
  const [profiles, setProfiles] = useState<ProfileSummary[]>(
    hasDemo ? [demoProfile, ...previousProfiles] : previousProfiles
  )
  const [selectedId, setSelectedId] = useState<string | null>(hasDemo ? demoProfile.id : null)
  const [screen, setScreen] = useState<Screen>(initialScreen)
  const selected = profiles.find(profile => profile.id === selectedId)
  const canRegister = !profiles.some(profile => profile.status === 'ACTIVE')

  function deleteProfile() {
    if (selected?.status !== 'ACTIVE') return
    const deletedOn = new Date().toLocaleDateString('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: 'short', year: 'numeric',
    })
    setProfiles(profiles.map(profile => profile.id === selected.id
      ? { ...profile, status: 'DELETED', deletedOn }
      : profile))
    setScreen('login')
  }

  if (selected && (screen === 'workspace' || screen === 'profile')) {
    return (
      <div className="app">
        <Workspace profile={selected} openProfile={screen === 'profile'}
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
            setProfiles([{ ...profile, activeDays: 0, learningMinutes: 0 }, ...profiles])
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
