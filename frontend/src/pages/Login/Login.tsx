import { useState } from 'react'
import Button from '../../components/common/Button/Button'
import type { ProfileSummary } from '../../types/profile'
import './Login.css'

interface LoginProps {
  active: ProfileSummary
  history: ProfileSummary[]
}

function Statistics({ profiles, selected }: {
  profiles: ProfileSummary[]
  selected: ProfileSummary
}) {
  return (
    <section className="login-panel statistics" aria-labelledby="statistics-heading">
      <h2 id="statistics-heading">
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M2 9 16 2 30 9 16 16Z M8 13 2 16 16 23 30 16 24 13 M8 20 2 23 16 30 30 23 24 20" />
        </svg>
        Statistics
      </h2>
      <table aria-labelledby="statistics-heading">
        <thead>
          <tr>
            <th scope="col">Profile</th>
            <th scope="col">Active days</th>
            <th scope="col">Total learning time</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {profiles.map(profile => (
            <tr key={profile.id} aria-current={profile.id === selected.id}>
              <th scope="row">
                <div className="login-person">
                  <img src={profile.avatar} alt="" />
                  <span>{profile.name}</span>
                </div>
              </th>
              <td>{profile.activeDays}</td>
              <td>{(profile.learningMinutes / 60).toFixed(1)} h</td>
              <td><span className={`profile-status ${profile.status}`}>{profile.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      {selected.status !== 'ACTIVE' && (
        <div className="login-notice" role="status">
          <p><strong>DEAD:</strong> The challenge failed.</p>
          <p><strong>DELETED:</strong> The user deleted the profile before failing.</p>
          <p>Both profiles can log in to view history only.</p>
        </div>
      )}
    </section>
  )
}

export default function Login({ active, history }: LoginProps) {
  const profiles = [active, ...history]
  const [selectedId, setSelectedId] = useState(active.id)
  const [signedIn, setSignedIn] = useState(false)
  const selected = profiles.find(profile => profile.id === selectedId) ?? active

  return (
    <main className="login-page">
      <section className="login-panel login-controls" aria-labelledby="login-title">
        <h1 id="login-title">{signedIn ? 'Logged in' : 'Log in'}</h1>
        <img className="login-avatar" src={selected.avatar} alt={selected.name} />
        {signedIn ? (
          <div className="login-session">
            <div role="status">
              <h2>{selected.name}</h2>
              <span className={`profile-status ${selected.status}`}>{selected.status}</span>
              {selected.status !== 'ACTIVE' && <p>View history only</p>}
            </div>
            <Button onClick={() => setSignedIn(false)}>Log out</Button>
          </div>
        ) : (
          <form onSubmit={event => {
            event.preventDefault()
            setSignedIn(true)
          }}>
            <div className="login-picker">
              <label htmlFor="login-profile">Select profile</label>
              <select id="login-profile" value={selected.id}
                onChange={event => setSelectedId(event.target.value)}>
                {profiles.map(profile => (
                  <option key={profile.id} value={profile.id}>{profile.name}</option>
                ))}
              </select>
            </div>
            <Button type="submit">Login</Button>
            <Button disabled>Create profile</Button>
            <p className="login-hint"><span aria-hidden="true">ⓘ</span> Only one active profile is allowed.</p>
          </form>
        )}
      </section>
      <Statistics profiles={profiles} selected={selected} />
    </main>
  )
}
