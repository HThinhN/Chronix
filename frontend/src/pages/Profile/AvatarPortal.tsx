import { useState } from 'react'
import { avatars } from '../../assets/avatars'
import './AvatarPortal.css'

interface AvatarPortalProps {
  avatar: string
  name: string
}

export default function AvatarPortal({ avatar, name }: AvatarPortalProps) {
  const [failed, setFailed] = useState<string>()
  const source = !avatar || failed === avatar ? avatars[0].src : avatar
  const builtIn = avatars.some(option => option.src === source)

  return (
    <div className="profile-avatar-stage">
      <div className="avatar-portal" aria-hidden="true">
        <div className="portal-ring" />
        <div className="portal-orbit"><i /><i /><i /><i /></div>
        <div className="portal-floor" />
        <div className="portal-particles"><i /><i /><i /><i /><i /><i /><i /><i /></div>
      </div>
      <img
        className={builtIn ? 'profile-avatar-image built-in-avatar' : 'profile-avatar-image'}
        src={source}
        alt={name + ' account avatar'}
        onError={() => setFailed(avatar)}
      />
    </div>
  )
}
