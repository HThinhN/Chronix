import { hours } from '../../types/study'
import { formatHours } from '../../utils/formatHours'
import { api, ApiError } from '../../api/client'
import { useAction } from '../../api/useAction'
import { useEffect, useRef, useState } from 'react'
import { Identity } from '../../components/layout/ProfileMenu/ProfileMenu'
import type { ProfileSummary } from '../../types/profile'
import AvatarPortal from './AvatarPortal'
import AvatarDialog from './AvatarDialog'
import { usePortalAvatar } from './usePortalAvatar'
import './Profile.css'

function Trash() {
  return <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 6H22M5 6L6 22H18L19 6M9 6V2H15V6M10 10V18M14 10V18" />
  </svg>
}

export default function Profile({ profile, onBack, onDelete, onPermanentDelete, persistedPortal = false }: {
  persistedPortal?: boolean
  profile: ProfileSummary
  onBack: () => void
  onDelete: () => void | Promise<void>
  onPermanentDelete: () => void | Promise<void>
}) {
  const action = useAction()
  const avatarAction = useAction()
  const removeDialog = useRef<HTMLDialogElement>(null)
  const busyDialog = useRef<HTMLDialogElement>(null)
  const [notice, setNotice] = useState('')
  const portal = usePortalAvatar(profile.id, persistedPortal)
  const savedAvatar = portal.url ?? profile.avatar
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [preview, setPreview] = useState<{ url: string, file: File }>()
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
  async function mutateAvatar(operation: () => Promise<void>, success: string) {
    if (!active || !persistedPortal || portal.loading || portal.error || avatarAction.pending || busyDialog.current?.open) return
    setNotice('')
    busyDialog.current?.showModal()
    try {
      await avatarAction.run(async () => {
        try {
          await operation()
        } catch (error) {
          // A timeout or server failure may have happened after the write committed.
          if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500 || error.status === 409) {
            setPreview(undefined)
            portal.reload()
            throw new Error('Change could not be confirmed. Check the reloaded portal before retrying. ' + (error instanceof Error ? error.message : ''))
          }
          throw error
        }
        setPreview(undefined)
        portal.reload()
        setNotice(success)
      })
    } finally {
      busyDialog.current?.close()
    }
  }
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
            <AvatarPortal avatar={active && preview ? preview.url : savedAvatar} name={profile.name} />
            <div className="profile-avatar-footer">
              <div className="profile-avatar-label">
                <strong>{active && preview ? 'Avatar preview' : portal.url ? 'Saved portal avatar' : 'Account avatar'}</strong>
                {portal.loading && <small role="status">Loading portal avatar...</small>}
                {portal.error && <small role="alert" className="avatar-error">{portal.error}</small>}
                {avatarAction.error && <small role="alert" className="avatar-error">{avatarAction.error}</small>}
                {notice && !portal.loading && !portal.error && <small role="status">{notice}</small>}
                {active && preview && <small role="status">{preview.file.name} · Not saved</small>}
              </div>
              <div className="profile-avatar-actions">
                {portal.error && <button type="button" onClick={portal.reload}>Retry</button>}
                {active && preview && <button type="button" disabled={avatarAction.pending} onClick={() => { setPreview(undefined); avatarAction.clearError() }}>Discard Preview</button>}
                {active && persistedPortal && preview && <button type="button" className="avatar-primary"
                  disabled={avatarAction.pending || portal.loading || !!portal.error}
                  onClick={() => void mutateAvatar(() => api.savePortalAvatar(profile.id, preview.file), 'Avatar saved.')}>Save Avatar</button>}
                {active && persistedPortal && portal.url && !preview && <button type="button"
                  disabled={avatarAction.pending || portal.loading || !!portal.error}
                  onClick={() => removeDialog.current?.showModal()}>Remove Avatar</button>}
                <button ref={changeButton} type="button" className="avatar-primary" disabled={!active || portal.loading || !!portal.error || avatarAction.pending}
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
        {active && avatarOpen && <AvatarDialog persistedPortal={persistedPortal} currentAvatar={preview?.url ?? savedAvatar} onClose={closeAvatar}
          onPreview={file => {
            setNotice('')
            avatarAction.clearError()
            setPreview({ url: URL.createObjectURL(file), file })
            closeAvatar()
          }} />}
        {active && persistedPortal && <dialog ref={removeDialog} aria-labelledby="remove-avatar-heading">
          <h2 id="remove-avatar-heading">Remove Portal Avatar?</h2>
          <p>Your original account avatar will appear in the portal. Your account and learning history will not change.</p>
          <div>
            <button type="button" autoFocus onClick={() => removeDialog.current?.close()}>Cancel</button>
            <button type="button" className="danger" onClick={() => {
              removeDialog.current?.close()
              void mutateAvatar(() => api.removePortalAvatar(profile.id), 'Portal avatar removed.')
            }}>Remove</button>
          </div>
        </dialog>}
        <dialog ref={busyDialog} aria-labelledby="avatar-busy" onCancel={event => event.preventDefault()}>
          <h2 id="avatar-busy">Updating portal avatar...</h2>
          <p role="status">Please wait for Chronix to confirm the change.</p>
        </dialog>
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
