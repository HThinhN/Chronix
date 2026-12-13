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

const preview = demo === 'menu' || demo === 'profile'

function App() {
  const [history, setHistory] = useState(previousProfiles)
  const [openProfile, setOpenProfile] = useState(demo === 'profile')
  const [session, setSession] = useState<ProfileSummary | null>(preview ? demoProfile : null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [registering, setRegistering] = useState(false)
  const [active, setActive] = useState<ProfileSummary | null>(() =>
    demo === 'login' || preview ? demoProfile : null
  )

  if (session) {
    return (
      <div className="app">
        <Workspace profile={session} openProfile={openProfile}
          onLogout={() => {
            setOpenProfile(false)
            setSession(null)
          }}
          onDelete={() => {
            if (session.status !== 'ACTIVE' || session.id !== active?.id) return
            const deletedOn = new Date().toLocaleDateString('en-GB', {
              day: '2-digit', month: 'short', year: 'numeric',
            })
            setHistory([{ ...session, status: 'DELETED', deletedOn }, ...history])
            setSelectedId(session.id)
            setActive(null)
            setOpenProfile(false)
            setSession(null)
          }} />
      </div>
    )
  }

  return (
    <div className="app">
      <Header />
      {(active || selectedId !== null) && !registering ? (
        <Login active={active} history={history} onRegister={() => setRegistering(true)} selectedId={selectedId}
          onSelect={setSelectedId} onLogin={setSession} />
      ) : registering ? (
        <Register history={history}
          onCancel={() => setRegistering(false)}
          onCreate={profile => {
            setActive({ ...profile, activeDays: 0, learningMinutes: 0 })
            setSelectedId(profile.id)
            setRegistering(false)
          }}
        />
      ) : (
        <FirstLaunch onCreateProfile={() => setRegistering(true)} />
      )}
    </div>
  )
}

export default App
