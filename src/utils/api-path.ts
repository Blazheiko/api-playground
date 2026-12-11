// The playground talks to a core whose routes live under its API_PATH_PREFIX. VITE_API_PATH_PREFIX
// (default "api") says the same here, so the route list, the health check and the proxy do not
// assume /api.
import { normalizeApiPrefix } from '@/utils/api-prefix'

export { normalizeApiPrefix }

export const API_PATH_PREFIX = normalizeApiPrefix(import.meta.env.VITE_API_PATH_PREFIX)

/** `<baseUrl>/<prefix>/<path>`; an empty baseUrl gives a same-origin path (dev proxy). */
export const apiUrl = (baseUrl: string, path: string, prefix: string = API_PATH_PREFIX): string =>
    `${baseUrl.trim().replace(/\/+$/, '')}/${prefix}/${path.replace(/^\/+/, '')}`

/** http → ws, https → wss (never https → ws://). */
export const toWsUrl = (httpUrl: string): string =>
    httpUrl
        .trim()
        .replace(/^https:\/\//i, 'wss://')
        .replace(/^http:\/\//i, 'ws://')

/** What `websocketUrl` needs of `window.location`. */
export interface PageLocation {
    protocol: string
    host: string
}

const isPageOrigin = (base: string, page: PageLocation): boolean => {
    try {
        return new URL(base).origin === `${page.protocol}//${page.host}`
    } catch {
        return false
    }
}

/**
 * Where the WebSocket connects, by the same rule as the HTTP requests: the effective
 * `settings.baseUrl` (a URL set in the UI or VITE_API_BASE_URL) decides the mode.
 * - empty, or the page's own origin (a saved `http://localhost:5174`): the same-origin proxy,
 *   `ws(s)://<page host>/<prefix>/websocket`, as the HTTP requests to that origin go. The `wsUrl`
 *   of the core is ignored here: the core builds it from its DOMAIN, which would bypass the proxy;
 * - another origin: direct, the core's `wsUrl` when a response named one, else the baseUrl's own
 *   endpoint.
 * The token is never part of the URL: it goes in its own field (the `wsToken` of the response).
 */
export const websocketUrl = (
    baseUrl: string,
    page: PageLocation,
    prefix: string = API_PATH_PREFIX,
    coreWsUrl?: string,
): string => {
    const base = baseUrl.trim().replace(/\/+$/, '')
    if (base === '' || isPageOrigin(base, page)) {
        const scheme = page.protocol === 'https:' ? 'wss' : 'ws'
        return `${scheme}://${page.host}/${prefix}/websocket`
    }
    if (coreWsUrl !== undefined && coreWsUrl.trim() !== '') return coreWsUrl.trim()
    return `${toWsUrl(base)}/${prefix}/websocket`
}
