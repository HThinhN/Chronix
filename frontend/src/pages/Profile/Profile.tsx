import { hours } from '../../types/study'
import { formatHours } from '../../utils/formatHours'
import { useAction } from '../../api/useAction'
import { useRef } from 'react'
import { Identity } from '../../components/layout/ProfileMenu/ProfileMenu'
import type { ProfileSummary } from '../../types/profile'
import './Profile.css'

const calendar = 'M2 5H22V22H2ZM2 10H22M7 2V7M17 2V7'
const layers = 'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17'

function Trash() {
  return <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 6H22M5 6L6 22H18L19 6M9 6V2H15V6M10 10V18M14 10V18" />
  </svg>
}

export default function Profile({ profile, onBack, onDelete, onPermanentDelete }: {
  profile: ProfileSummary
  onBack: () => void
  onDelete: () => void | Promise<void>
  onPermanentDelete: () => void | Promise<void>
}) {
  const action = useAction()
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const active = profile.status === 'ACTIVE'
  const deleted = profile.status === 'DELETED'
  const rows = [
    ['Active days', profile.activeDays, calendar],
    ['Total learning time', profile.learningUnits == null ? formatHours(profile.learningMinutes) : hours(profile.learningUnits), layers],
    [deleted ? 'Deleted on' : active ? 'Current week' : 'Last week',
      deleted ? profile.deletedOn : profile.week, calendar],
    ['Storage balance', profile.balance != null ? hours(profile.balance) : profile.balanceMinutes == null ? null : formatHours(profile.balanceMinutes), layers],
  ] as const

  return (
    <main className="profile-page">
      <section className="profile-card">
        <header>
          <h1>Profile</h1>
          <button onClick={onBack}>&larr; Back</button>
        </header>
        <div className="profile-details">
          <section className="profile-panel profile-avatar-panel" aria-labelledby="avatar-heading">
            <h2 id="avatar-heading" className="profile-panel-heading">Avatar Portal</h2>
            <div className="profile-avatar-stage">
              <img className="profile-avatar-image" src={profile.avatar} alt={profile.name} />
            </div>
          </section>
          <section className="profile-panel profile-information" aria-labelledby="info-heading">
            <h2 id="info-heading" className="profile-panel-heading">Profile Information</h2>
            <div className="profile-information-body">
              <Identity profile={profile} fitName />
              <dl>
                {rows.map(([label, value, path]) => (
                  <div key={label}>
                    <dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>{label}</dt>
                    <dd>{value ?? 'Not available'}</dd>
                  </div>
                ))}
              </dl>
              <footer>
                {active ? <p>After deletion, you can still log in to view your history.</p> :
                  <p>{deleted ? 'Profile deleted.' : 'Challenge failed.'} Read-only mode. <span>View history only</span></p>}
                <button className="danger" disabled={!active && !deleted} onClick={() => {
                  dialog.current?.showModal()
                  cancelButton.current?.focus()
                }}>
                  <Trash />{deleted ? 'Permanently Delete Account' : 'Delete Account'}
                </button>
              </footer>
            </div>
          </section>
        </div>
        {(active || deleted) && (
          <dialog onCancel={event => { if (action.pending) event.preventDefault() }} ref={dialog} aria-labelledby="delete-heading" aria-describedby="delete-question">
            <Trash />
            <h2 id="delete-heading">{deleted ? 'Permanently Delete Account' : 'Delete Account'}</h2>
            <p id="delete-question">Are you sure you want to {deleted ? 'permanently ' : ''}delete {profile.name}?</p>
            <small>{deleted ? 'All Archive, Challenge, dates, tickets and Storage history will be removed. This cannot be undone.' : "You can still log in to view your history, but you can't continue the challenge."}</small>
            {action.error && <p role="alert">{action.error}</p>}
            <div className={deleted ? 'permanent-actions' : undefined}>
              {deleted && <button disabled={action.pending} ref={cancelButton} onClick={() => dialog.current?.close()}>Cancel</button>}
              <button disabled={action.pending} className="danger" onClick={() => void action.run(deleted ? onPermanentDelete : onDelete)}>{deleted ? 'Delete Permanently' : 'Yes'}</button>
              {!deleted && <button disabled={action.pending} ref={cancelButton} onClick={() => dialog.current?.close()}>No</button>}
            </div>
          </dialog>
        )}
      </section>
    </main>
  )
}
