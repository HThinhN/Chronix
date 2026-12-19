const mode = import.meta.env.MODE
export const environment = mode === 'e2e' ? 'e2e' : mode === 'production' ? 'prod' : 'dev'
const ports = { dev: 8082, prod: 8080, e2e: 8081 }
export const origin = (import.meta.env.VITE_API_BASE_URL || `http://127.0.0.1:${ports[environment]}`).replace(/\/+$/, '')
export const originMatchesEnvironment = ["http://127.0.0.1:", "http://localhost:"].some(prefix => origin === prefix + ports[environment])
