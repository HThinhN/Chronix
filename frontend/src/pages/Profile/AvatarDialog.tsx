import { useEffect, useRef, useState } from 'react'
import { AVATAR_TYPES, validateAvatarBytes, validateAvatarDimensions, validateAvatarSize } from './avatarValidation'

interface AvatarDialogProps {
  persistedPortal?: boolean
  currentAvatar: string
  onClose: () => void
  onPreview: (file: File) => void
}

export default function AvatarDialog({ currentAvatar, onClose, onPreview, persistedPortal = false }: AvatarDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const lifecycle = useRef({ revision: 0, url: null as string | null })
  const [selection, setSelection] = useState<{ file: File, url: string }>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const state = lifecycle.current
    dialog.current?.showModal()
    return () => {
      state.revision++
      if (state.url) URL.revokeObjectURL(state.url)
      state.url = null
    }
  }, [])

  async function choose(file: File) {
    const state = lifecycle.current
    const request = ++state.revision
    setError('')
    setLoading(true)
    setSelection(undefined)
    if (state.url) URL.revokeObjectURL(state.url)
    state.url = null
    let url: string | undefined
    try {
      validateAvatarSize(file.size)
      if (file.type && !AVATAR_TYPES.includes(file.type)) {
        throw new Error('Choose a PNG, JPEG, WebP or GIF image.')
      }
      validateAvatarBytes(new Uint8Array(await file.arrayBuffer()), file.type)
      if (request !== state.revision) return
      url = URL.createObjectURL(file)
      const image = new Image()
      image.src = url
      try { await image.decode() } catch { throw new Error("Could not read this image. Choose another file.") }
      validateAvatarDimensions(image.naturalWidth, image.naturalHeight)
      if (request !== state.revision) return
      state.url = url
      setSelection({ file, url })
      url = undefined
    } catch (cause) {
      if (request === state.revision) setError(cause instanceof Error ? cause.message : 'Could not read this image.')
    } finally {
      if (url) URL.revokeObjectURL(url)
      if (request === state.revision) setLoading(false)
    }
  }

  return (
    <dialog ref={dialog} className="avatar-dialog" aria-labelledby="avatar-dialog-heading"
      onCancel={event => { event.preventDefault(); dialog.current?.close(); onClose() }}>
      <h2 id="avatar-dialog-heading">Change Avatar</h2>
      <p>Choose an image or animated GIF for your account.</p>
      <div className="avatar-dialog-file">
        <img src={selection?.url ?? currentAvatar} alt="Avatar preview" />
        <div>
          <strong>{selection?.file.name ?? 'Current avatar'}</strong>
          <small>PNG, JPEG, WebP or GIF · Up to 10 MiB</small>
          <input ref={input} type="file" accept={AVATAR_TYPES.join(',')} hidden onChange={event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void choose(file)
          }} />
          <button type="button" onClick={() => input.current?.click()} disabled={loading}>
            {loading ? 'Checking…' : 'Choose File'}
          </button>
        </div>
      </div>
      {error && <p className="avatar-error" role="alert">{error}</p>}
      <p className="avatar-preview-note">{persistedPortal ? 'Preview in the portal, then save to your account. Your main avatar stays unchanged.' : 'Demo preview only. No changes are saved.'}</p>
      <div className="avatar-dialog-actions">
        <button type="button" onClick={() => { dialog.current?.close(); onClose() }}>Cancel</button>
        <button className="avatar-primary" type="button" disabled={!selection || loading}
          onClick={() => { if (selection) { dialog.current?.close(); onPreview(selection.file) } }}>Preview in Portal</button>
      </div>
    </dialog>
  )
}
