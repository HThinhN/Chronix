import { useRef, useState } from 'react'
import { errorMessage } from './client'

// The ref closes the gap before React renders disabled controls.
export function useAction() {
  const running = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => void | Promise<void>) {
    if (running.current) return false
    running.current = true
    setPending(true)
    setError('')
    try {
      await action()
      return true
    } catch (cause) {
      setError(errorMessage(cause))
      return false
    } finally {
      running.current = false
      setPending(false)
    }
  }
  return { pending, error, run, clearError: () => setError('') }
}
