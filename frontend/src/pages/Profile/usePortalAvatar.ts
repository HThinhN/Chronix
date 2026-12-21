import { useEffect, useState } from 'react'
import { api, errorMessage } from '../../api/client'

// Only API sessions load portal bytes. Explicit demos never access the backend.
export function usePortalAvatar(id: string, enabled: boolean) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{ revision: number, url?: string, error?: string }>()
  useEffect(() => {
    if (!enabled) return
    let disposed = false
    let url: string | undefined
    api.portalAvatar(id).then(blob => {
      if (disposed) return
      url = blob ? URL.createObjectURL(blob) : undefined
      setResult({ revision, url })
    }).catch(error => {
      if (!disposed) setResult({ revision, error: errorMessage(error) })
    })
    return () => {
      disposed = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, enabled, revision])
  const current = enabled && result?.revision === revision ? result : undefined
  return {
    url: current?.url,
    error: current?.error,
    loading: enabled && !current,
    reload: () => setRevision(value => value + 1),
  }
}
