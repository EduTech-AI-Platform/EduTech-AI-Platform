// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ConfigEnv, ProxyOptions, UserConfig } from 'vite'
import configuration from './vite.config'

// The shared React cleanup clears storage; this server-configuration test has no DOM.
beforeAll(() => vi.stubGlobal('localStorage', { clear: vi.fn() }))
afterAll(() => vi.unstubAllGlobals())
afterEach(() => vi.unstubAllEnvs())

describe('monitoring gateway dev proxy', () => {
  it('puts the upgrade-capable monitoring route before user sockets and uses the HTTP gateway', () => {
    vi.stubEnv('GATEWAY_PROXY_URL', 'http://gateway.test:9000')
    const config = (configuration as (env: ConfigEnv) => UserConfig)({ command: 'serve', mode: 'test' })
    const proxy = config.server!.proxy!
    expect(Object.keys(proxy).indexOf('/ws/monitoring')).toBeLessThan(Object.keys(proxy).indexOf('/ws'))
    expect(proxy['/ws/monitoring']).toMatchObject({ target: 'http://gateway.test:9000', ws: true })
    expect((proxy['/api'] as ProxyOptions).target).toBe('http://gateway.test:9000')
    expect((proxy['/ws'] as ProxyOptions).target).not.toBe('http://gateway.test:9000')
  })

  it('derives the socket gateway from the configured API origin when no override is set', () => {
    vi.stubEnv('GATEWAY_PROXY_URL', '')
    vi.stubEnv('VITE_API_URL', 'https://exam.test/api')
    const config = (configuration as (env: ConfigEnv) => UserConfig)({ command: 'serve', mode: 'test' })
    expect(config.server!.proxy!['/ws/monitoring']).toMatchObject({ target: 'https://exam.test', ws: true })
  })
})
