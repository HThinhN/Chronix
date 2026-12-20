import { resolveApiOrigin } from './routing'

const mode = import.meta.env.MODE
export const environment = mode === 'e2e' ? 'e2e' : mode === 'production' ? 'prod' : 'dev'
export const { origin, originMatchesEnvironment } = resolveApiOrigin(
  environment, window.location.origin, import.meta.env.VITE_API_BASE_URL,
  import.meta.env.VITE_CHRONIX_SAME_ORIGIN === 'true',
)
