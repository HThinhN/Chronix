import { hours } from '../../types/study'
import { formatHours } from '../../utils/formatHours'
import { useAction } from '../../api/useAction'
import { useEffect, useRef, useState } from 'react'
import { Identity } from '../../components/layout/ProfileMenu/ProfileMenu'
import type { ProfileSummary } from '../../types/profile'
import AvatarPortal from './AvatarPortal'
import AvatarDialog from './AvatarDialog'
import './Profile.css'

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
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [preview, setPreview] = useState<{ url: string, fileName: string }>()
  const changeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url) }, [preview])
  function closeAvatar() {
    setAvatarOpen(false)
    changeButton.current?.focus()
  }
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const active = profile.status === 'ACTIVE'
  const deleted = profile.status === 'DELETED'
  const rows = [
    ['Active days', profile.activeDays],
    ['Total learning time', profile.learningUnits == null ? formatHours(profile.learningMinutes) : hours(profile.learningUnits)],
    [deleted ? 'Deleted on' : active ? 'Current week' : 'Last week',
      deleted ? profile.deletedOn : profile.week],
    ['Storage balance', profile.balance != null ? hours(profile.balance) : profile.balanceMinutes == null ? null : formatHours(profile.balanceMinutes)],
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
            <AvatarPortal avatar={active && preview ? preview.url : profile.avatar} name={profile.name} />
            <div className="profile-avatar-footer">
              <div className="profile-avatar-label">
                <strong>{active && preview ? 'Avatar preview' : 'Account avatar'}</strong>
                {active && preview && <small role="status">{preview.fileName} · Not saved</small>}
              </div>
              <div className="profile-avatar-actions">
                {active && preview && <button type="button" onClick={() => setPreview(undefined)}>Discard Preview</button>}
                <button ref={changeButton} type="button" className="avatar-primary" disabled={!active}
                  onClick={() => setAvatarOpen(true)}>Change Avatar</button>
              </div>
            </div>
          </section>
          <section className="profile-panel profile-information" aria-labelledby="info-heading">
            <h2 id="info-heading" className="profile-panel-heading">Profile Information</h2>
            <div className="profile-information-body">
              <Identity profile={profile} fitName showAvatar={false} />
              <dl className="profile-stats">
                {rows.slice(0, 2).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value ?? 'Not available'}</dd>
                  </div>
                ))}
              </dl>
              <details className="profile-learning" open>
                <summary>Learning details <span className="profile-chevron" aria-hidden="true" /></summary>
                <dl className="profile-learning-rows">
                  {rows.slice(2).map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value ?? 'Not available'}</dd>
                    </div>
                  ))}
                </dl>
              </details>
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
        {active && avatarOpen && <AvatarDialog currentAvatar={preview?.url ?? profile.avatar} onClose={closeAvatar}
          onPreview={file => {
            setPreview({ url: URL.createObjectURL(file), fileName: file.name })
            closeAvatar()
          }} />}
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
