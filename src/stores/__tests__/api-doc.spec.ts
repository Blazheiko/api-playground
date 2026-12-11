import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A route declared through a contract (ADR 0005, 0006) is serialized with the whole
// path of its contract as `url` and in `contractPath`, not with a path relative to its group.
// The playground put the group prefix in front of it once more, so its forms sent requests of
// those routes to `/api/admin/admin/users` and the WS event `api/support/support/…`.

// One shared spy, so the test can check the call. Without `setPathPrefix` in the mock,
// `fetchRoutes()` threw a TypeError after building the routes, caught it into `store.error`, and
// the test stayed green.
const setPathPrefix = vi.fn()

vi.mock('@/stores/api-settings', () => ({
    useApiSettingsStore: () => ({
        settings: { baseUrl: 'http://api.test', globalHeaders: {} },
        setPathPrefix,
    }),
}))

const doc = {
    version: 1,
    pathPrefix: 'api',
    httpRoutes: [
        {
            prefix: 'admin',
            middlewares: [],
            group: [
                {
                    method: 'get',
                    url: '/admin/users',
                    contractPath: '/admin/users',
                    middlewares: [],
                },
                { method: 'get', url: '/raw', middlewares: [] },
            ],
        },
        // A route at the top level of the table, outside any group.
        { method: 'get', url: '/ping', middlewares: [] },
    ],
    wsRoutes: [
        {
            prefix: 'support',
            middlewares: [],
            group: [
                {
                    method: 'ws',
                    url: '/support/support_chat',
                    contractPath: '/support/support_chat',
                    middlewares: [],
                },
            ],
        },
    ],
}

const jsonResponse = (body: unknown, status = 200): Response =>
    new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    })

beforeEach(() => {
    setActivePinia(createPinia())
    setPathPrefix.mockClear()
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.resolve(jsonResponse(doc))),
    )
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

describe('the full URL of a route in the playground', () => {
    it('is the prefix and the contract path for a route with a contract', async () => {
        const { useApiStore } = await import('../api-doc')
        const store = useApiStore()

        await store.fetchRoutes()

        expect(store.error).toBeNull()
        expect(setPathPrefix).toHaveBeenCalledTimes(1)
        expect(setPathPrefix).toHaveBeenCalledWith('api')
        expect(store.flatHttpRoute.map((route) => route.fullUrl)).toEqual([
            'api/admin/users',
            'api/admin/raw',
            'api/ping',
        ])
        expect(store.flatWsRoute.map((route) => route.fullUrl)).toEqual([
            'api/support/support_chat',
        ])
    })
})

describe('a broken route map', () => {
    it('is an error with its reason, and no routes are shown', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.resolve(jsonResponse({ ...doc, wsRoutes: undefined }))),
        )
        const { useApiStore } = await import('../api-doc')
        const store = useApiStore()

        await store.fetchRoutes()

        expect(store.error).toBe('Invalid /doc/routes answer: wsRoutes')
        expect(store.flatHttpRoute).toEqual([])
        expect(setPathPrefix).not.toHaveBeenCalled()
    })

    it('a 404 names the prefix and DOC_PAGE / APP_ENV', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.resolve(jsonResponse({}, 404))),
        )
        const { useApiStore } = await import('../api-doc')
        const store = useApiStore()

        await store.fetchRoutes()

        expect(store.error).toMatch(/VITE_API_PATH_PREFIX.*DOC_PAGE=true/)
    })
})
