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

function App() {
  const [session, setSession] = useState<ProfileSummary | null>(demo === 'menu' ? demoProfile : null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [registering, setRegistering] = useState(false)
  const [active, setActive] = useState<ProfileSummary | null>(() =>
    demo === 'login' || demo === 'menu' ? demoProfile : null
  )

  if (session) {
    return (
      <div className="app">
        <Workspace profile={session} onLogout={() => setSession(null)} />
      </div>
    )
  }

  return (
    <div className="app">
      <Header />
      {active ? (
        <Login active={active} history={previousProfiles} selectedId={selectedId}
          onSelect={setSelectedId} onLogin={setSession} />
      ) : registering ? (
        <Register
          onCancel={() => setRegistering(false)}
          onCreate={profile => setActive({ ...profile, activeDays: 0, learningMinutes: 0 })}
        />
      ) : (
        <FirstLaunch onCreateProfile={() => setRegistering(true)} />
      )}
    </div>
  )
}

export default App
