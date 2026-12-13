import { useState, type FormEvent } from 'react'
import Button from '../../components/common/Button/Button'
import Input from '../../components/common/Input/Input'
import { previousProfiles } from '../../mocks/profiles'
import type { Profile } from '../../types/profile'
import { avatars } from '../../assets/avatars'
import './Register.css'

interface RegisterProps {
  onCancel: () => void
  onCreate: (profile: Profile) => void
}

function nameKey(value: string) {
  return value.trim().normalize('NFC').toLowerCase()
}

function validateName(name: string) {
  const key = nameKey(name)
  if (!key) return 'Enter a profile name.'
  if (previousProfiles.some(profile => nameKey(profile.name) === key)) {
    return 'This name is already taken. Names of deleted or failed profiles cannot be reused.'
  }
  return ''
}

export default function Register({ onCancel, onCreate }: RegisterProps) {
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)
  const [avatar, setAvatar] = useState<string>(avatars[0].src)
  const [uploadError, setUploadError] = useState('')
  const [loading, setLoading] = useState(false)
  const error = validateName(name)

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
    if (error || loading) return
    onCreate({ id: crypto.randomUUID(), name: name.trim(), avatar, status: 'ACTIVE' })
  }

  return (
    <main className="register">
      <div className="orbit" aria-hidden="true"><i /><i /><i /></div>
      <form className="register-card" onSubmit={submit} noValidate aria-labelledby="register-title">
        <img className="avatar-preview" src={avatar} alt="Selected avatar" />
        <h1 id="register-title">Create profile</h1>
        <div className="register-divider" />
        <fieldset disabled={loading}>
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
        <Input id="profile-name" label="Profile name" value={name} required
          autoComplete="off" placeholder="Enter profile name"
          onChange={event => {
            setName(event.target.value)
            setTouched(true)
          }}
          onBlur={() => setTouched(true)}
          error={touched ? error : ''} />
        <div className="register-actions">
          <Button onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={!!error || loading}>Create profile</Button>
        </div>
      </form>
    </main>
  )
}
