import { describe, expect, it } from 'vitest'

import { apiUrl, normalizeApiPrefix, toWsUrl, websocketUrl } from '../api-path'

describe('playground API paths', () => {
    it.each([
        [undefined, 'api'],
        ['', 'api'],
        ['/v1/', 'v1'],
        [' internal/api ', 'internal/api'],
    ])('normalizes the prefix %j to %j (item 62)', (raw, expected) => {
        expect(normalizeApiPrefix(raw)).toBe(expected)
    })

    it('builds URLs under the prefix, same-origin when baseUrl is empty', () => {
        expect(apiUrl('', 'doc/routes', 'api')).toBe('/api/doc/routes')
        expect(apiUrl('http://127.0.0.1:3000/', '/doc/routes', 'v1')).toBe(
            'http://127.0.0.1:3000/v1/doc/routes',
        )
        expect(apiUrl('https://api.example.test', 'ping', 'api')).toBe(
            'https://api.example.test/api/ping',
        )
    })

    it.each([
        ['http://localhost:3000', 'ws://localhost:3000'],
        ['https://api.example.test', 'wss://api.example.test'],
        ['HTTPS://API.EXAMPLE.TEST', 'wss://API.EXAMPLE.TEST'],
        ['ws://already', 'ws://already'],
    ])('maps %s to %s (item 63)', (input, expected) => {
        expect(toWsUrl(input)).toBe(expected)
    })
})

describe('websocketUrl: the mode follows the effective baseUrl, as HTTP does', () => {
    const page = { protocol: 'http:', host: 'localhost:5174' }
    const core = 'ws://127.0.0.1:3000/api/websocket'

    it('goes through the proxy when baseUrl is empty, ignoring the core wsUrl (built from DOMAIN)', () => {
        expect(websocketUrl('', page, 'api', core)).toBe('ws://localhost:5174/api/websocket')
        expect(websocketUrl('  ', page, 'internal/v1')).toBe(
            'ws://localhost:5174/internal/v1/websocket',
        )
        expect(websocketUrl('', { protocol: 'https:', host: 'dev.example.test' }, 'api')).toBe(
            'wss://dev.example.test/api/websocket',
        )
    })

    it('goes through the proxy when baseUrl is the page origin itself (a saved setting)', () => {
        expect(websocketUrl('http://localhost:5174', page, 'api', core)).toBe(
            'ws://localhost:5174/api/websocket',
        )
        expect(websocketUrl('http://localhost:5174/', page, 'internal/v1', core)).toBe(
            'ws://localhost:5174/internal/v1/websocket',
        )
    })

    it('goes direct when a baseUrl is set in the UI, though VITE_API_BASE_URL is empty', () => {
        // settings.baseUrl is the UI override here; the mode follows it, not the build variable.
        expect(websocketUrl('http://127.0.0.1:3000/', page, 'api')).toBe(
            'ws://127.0.0.1:3000/api/websocket',
        )
        expect(websocketUrl('https://api.example.test', page, 'internal/v1')).toBe(
            'wss://api.example.test/internal/v1/websocket',
        )
        expect(websocketUrl('http://127.0.0.1:3000', page, 'api', core)).toBe(core)
    })

    it('never carries the token', () => {
        expect(websocketUrl('', page, 'api')).not.toMatch(/token/i)
    })
})
