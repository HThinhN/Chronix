import { useState } from 'react'
import Header from './components/layout/Header/Header'
import FirstLaunch from './pages/FirstLaunch/FirstLaunch'
import Register from './pages/Register/Register'
import Login from './pages/Login/Login'
import { demoProfile, previousProfiles } from './mocks/profiles'
import type { ProfileSummary } from './types/profile'
import './App.css'

function App() {
  const [registering, setRegistering] = useState(false)
  const [active, setActive] = useState<ProfileSummary | null>(() =>
    new URLSearchParams(window.location.search).get('demo') === 'login' ? demoProfile : null
  )

  return (
    <div className="app">
      <Header />
      {active ? (
        <Login active={active} history={previousProfiles} />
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
