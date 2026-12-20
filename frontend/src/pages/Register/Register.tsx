import { useState, type FormEvent } from 'react'
import Button from '../../components/common/Button/Button'
import Input from '../../components/common/Input/Input'
import type { Profile } from '../../types/profile'
import { useAction } from '../../api/useAction'
import { avatars } from '../../assets/avatars'
import { createId } from '../../utils/createId'
import { MAX_PROFILE_NAME_LENGTH, normalizeProfileName, profileNameLength } from '../../utils/profileName'
import './Register.css'

interface RegisterProps {
  history: Profile[]
  onCancel: () => void
  onCreate: (profile: Profile) => void | Promise<void>
}

function nameKey(value: string) {
  return normalizeProfileName(value).toLowerCase()
}

function validateName(name: string, history: Profile[]) {
  const key = nameKey(name)
  if (!key) return 'Enter a profile name.'
  if (profileNameLength(name) > MAX_PROFILE_NAME_LENGTH) return `Profile name must be at most ${MAX_PROFILE_NAME_LENGTH} characters.`
  if (history.some(profile => nameKey(profile.name) === key)) {
    return 'This name is already taken. Names remain reserved until a profile is permanently deleted.'
  }
  return ''
}

export default function Register({ history, onCancel, onCreate }: RegisterProps) {
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)
  const [avatar, setAvatar] = useState<string>(avatars[0].src)
  const [uploadError, setUploadError] = useState('')
  const [loading, setLoading] = useState(false)
  const action = useAction()
  const error = validateName(name, history)

  async function upload(file: File) {
    setUploadError('')
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setUploadError('Choose a PNG, JPEG or WebP image.')
      return
    }
    setLoading(true)
    try {
      const image = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 384
      const side = Math.min(image.width, image.height)
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas unavailable')
      context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2,
        side, side, 0, 0, 384, 384)
      image.close()
      setAvatar(canvas.toDataURL())
    } catch {
      setUploadError('Could not read this image. Choose another file.')
    } finally {
      setLoading(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setTouched(true)
    if (error || loading || action.pending) return
    void action.run(() => onCreate({ id: createId(), name: normalizeProfileName(name), avatar, status: 'ACTIVE' }))
  }

  return (
    <main className="register">
      <div className="orbit" aria-hidden="true"><i /><i /><i /></div>
      <form className="register-card" onSubmit={submit} noValidate aria-labelledby="register-title">
        <img className="avatar-preview" src={avatar} alt="Selected avatar" />
        <h1 id="register-title">Create profile</h1>
        <div className="register-divider" />
        <fieldset disabled={loading || action.pending}>
          <legend>Choose avatar</legend>
          <label className="upload">
            <input type="file" accept="image/png,image/jpeg,image/webp"
              onChange={event => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void upload(file)
              }} />
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M12 16V3m-6 6 6-6 6 6M3 15v6h18v-6" />
            </svg>
            {loading ? 'Loading…' : 'Upload from computer'}
          </label>
          <div className="avatar-options">
            {avatars.map(option => (
              <button key={option.name} type="button" aria-label={option.name}
                aria-pressed={avatar === option.src}
                onClick={() => {
                  setAvatar(option.src)
                  setUploadError('')
                }}>
                <img src={option.src} alt="" />
              </button>
            ))}
          </div>
          <p className="field-error" role="alert">{uploadError}</p>
        </fieldset>
        <Input id="profile-name" label="Profile name" value={name} disabled={action.pending} required
          autoComplete="off" placeholder="Enter profile name (max 15 characters)"
          onChange={event => {
            setName(event.target.value)
            setTouched(true)
          }}
          onBlur={() => setTouched(true)}
          error={touched ? error : ''} />
        {action.error && <p role="alert" className="field-error">{action.error}</p>}
        <div className="register-actions">
          <Button disabled={action.pending} onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={!!error || loading || action.pending}>{action.pending ? 'Creating...' : 'Create profile'}</Button>
        </div>
      </form>
    </main>
  )
}
