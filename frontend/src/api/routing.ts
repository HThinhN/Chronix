export type Environment = 'dev' | 'prod' | 'e2e'

const apiPorts = { dev: 8082, prod: 8080, e2e: 8081 }
const uiPorts = { dev: 5173, prod: 4173, e2e: 5174 }
const shortAddresses = { dev: 'http://chronix-dev', prod: 'http://chronix', e2e: null }

export function resolveApiOrigin(environment: Environment, pageOrigin: string, override: string | undefined, sameOrigin: boolean) {
  const shortAddress = shortAddresses[environment]
  const isShortAddress = pageOrigin === shortAddress
  const isOtherShortAddress = ['http://chronix-dev', 'http://chronix'].includes(pageOrigin) && !isShortAddress
  const origin = (override || (sameOrigin || isShortAddress ? pageOrigin : `http://127.0.0.1:${apiPorts[environment]}`)).replace(/\/+$/, '')
  if (sameOrigin) {
    const uiHosts = ['localhost', '127.0.0.1', ...(environment === 'e2e' ? [] : [environment === 'dev' ? 'chronix-dev.localhost' : 'chronix.localhost'])]
    const allowed = isShortAddress || uiHosts.some(host => pageOrigin === `http://${host}:${uiPorts[environment]}`)
    return { origin, originMatchesEnvironment: allowed && origin === pageOrigin }
  }
  return { origin, originMatchesEnvironment: !isOtherShortAddress && (isShortAddress
    ? origin === shortAddress
    : ['http://127.0.0.1:', 'http://localhost:'].some(prefix => origin === prefix + apiPorts[environment])) }
}
