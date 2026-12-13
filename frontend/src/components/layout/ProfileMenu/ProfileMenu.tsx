import { useEffect, useRef, useState } from 'react'
import type { ProfileSummary } from '../../../types/profile'
import './ProfileMenu.css'

interface ProfileMenuProps {
  profile: ProfileSummary
  onProfile: () => void
  onLogout: () => void
}

export function Identity({ profile }: { profile: ProfileSummary }) {
  return (
    <span className="identity">
      <img src={profile.avatar} alt="" />
      <span>
        <b title={profile.name}>{profile.name}</b>
        <small className={profile.status}>{profile.status}</small>
      </span>
    </span>
  )
}

export default function ProfileMenu({ profile, onProfile, onLogout }: ProfileMenuProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  return (
    <div className="account" ref={root}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          setOpen(false)
          trigger.current?.focus()
        }
      }}>
      <button className="account-trigger" ref={trigger} aria-expanded={open}
        aria-controls="account-actions" onClick={() => setOpen(value => !value)}>
        <Identity profile={profile} />
      </button>
      <div className="account-actions" id="account-actions" hidden={!open}>
        <Identity profile={profile} />
        <button onClick={() => {
          setOpen(false)
          trigger.current?.focus()
          onProfile()
        }}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="7" r="5" />
            <path d="M2 21C2 12 22 12 22 21Z" />
          </svg>
          Profile
        </button>
        <button onClick={onLogout}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M13 6V3H3V21H13V18M9 12H23M18 7L23 12 18 17" />
          </svg>
          Log out
        </button>
      </div>
    </div>
  )
}
