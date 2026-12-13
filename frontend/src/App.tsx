import { useState } from 'react'
import Header from './components/layout/Header/Header'
import FirstLaunch from './pages/FirstLaunch/FirstLaunch'
import Register from './pages/Register/Register'
import type { Profile } from './types/profile'
import './App.css'

function App() {
  const [registering, setRegistering] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)

  return (
    <div className="app">
      <Header />
      {profile ? (
        <main className="register">
          <section className="register-card registration-success" role="status">
            <img className="avatar-preview" src={profile.avatar} alt="" />
            <h1>Profile created</h1>
            <p>{profile.name} · {profile.status}</p>
          </section>
        </main>
      ) : registering ? (
        <Register onCancel={() => setRegistering(false)} onCreate={setProfile} />
      ) : (
        <FirstLaunch onCreateProfile={() => setRegistering(true)} />
      )}
    </div>
  )
}

export default App
