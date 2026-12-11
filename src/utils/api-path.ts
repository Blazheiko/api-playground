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
