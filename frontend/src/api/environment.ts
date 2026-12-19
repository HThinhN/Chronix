const mode = import.meta.env.MODE
export const environment = mode === 'e2e' ? 'e2e' : mode === 'production' ? 'prod' : 'dev'
const ports = { dev: 8082, prod: 8080, e2e: 8081 }
const shortHost = environment === 'dev' ? 'chronix-dev' : environment === 'prod' ? 'chronix' : null
const shortAddress = shortHost === null ? null : `http://${shortHost}`
const isShortAddress = window.location.origin === shortAddress
const isOtherShortAddress = ['http://chronix-dev', 'http://chronix'].includes(window.location.origin) && !isShortAddress
export const origin = (import.meta.env.VITE_API_BASE_URL || (isShortAddress ? shortAddress! : `http://127.0.0.1:${ports[environment]}`)).replace(/\/+$/, '')
export const originMatchesEnvironment = !isOtherShortAddress && (isShortAddress
  ? origin === shortAddress
  : ["http://127.0.0.1:", "http://localhost:"].some(prefix => origin === prefix + ports[environment]))
