import type { ComponentProps } from 'react'

type InputProps = ComponentProps<'input'> & {
  id: string
  label: string
  error?: string
}

export default function Input({ id, label, error, ...props }: InputProps) {
  return (
    <div className="input-field">
      <label htmlFor={id}>{label}</label>
      <input {...props} id={id} aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined} />
      <p id={`${id}-error`} className="field-error" aria-live="polite">{error}</p>
    </div>
  )
}
