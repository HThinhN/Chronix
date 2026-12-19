import { useAction } from '../../api/useAction'
import Ranking from './Ranking'
import Button from '../../components/common/Button/Button'
import type { ProfileSummary } from '../../types/profile'
import './Login.css'

interface LoginProps {
  canRegister: boolean
  onRegister: () => void
  profiles: ProfileSummary[]
  selected: ProfileSummary
  onSelect: (id: string) => void
  onLogin: () => void | Promise<void>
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
      <Ranking profiles={profiles} selected={selected} />
      {selected.status !== 'ACTIVE' && (
        <div className="login-notice" role="status">
          <p><strong>DEAD:</strong> The challenge failed.</p>
          <p><strong>DELETED:</strong> The user deleted the profile before failing.</p>
          <p>Both profiles can view history. Only DELETED profiles can be permanently deleted.</p>
        </div>
      )}
    </section>
  )
}

export default function Login({ canRegister, onRegister, profiles, selected, onSelect, onLogin }: LoginProps) {

  const action = useAction()
  return (
    <main className="login-page">
      <section className="login-panel login-controls" aria-labelledby="login-title">
        <h1 id="login-title">Log in</h1>
        <img className="login-avatar" src={selected.avatar} alt={selected.name} />
        <form onSubmit={event => {
          event.preventDefault()
          void action.run(onLogin)
        }}>
          <div className="login-picker">
            <label htmlFor="login-profile">Select profile</label>
            <select disabled={action.pending} id="login-profile" value={selected.id}
              onChange={event => onSelect(event.target.value)}>
              {profiles.map(profile => (
                <option key={profile.id} value={profile.id}>{profile.name}</option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={action.pending}>{action.pending ? 'Loading...' : 'Login'}</Button>
          {action.error && <p role="alert">{action.error}</p>}
          <Button disabled={!canRegister || action.pending} onClick={onRegister}>Create profile</Button>
          <p className="login-hint"><span aria-hidden="true">ⓘ</span> Only one active profile is allowed.</p>
        </form>
      </section>
      <Statistics profiles={profiles} selected={selected} />
    </main>
  )
}
