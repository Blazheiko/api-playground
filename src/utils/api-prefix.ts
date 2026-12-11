// The rule of the core for API_PATH_PREFIX (vibe-template `shared/api-prefix`, copied): the
// playground reads VITE_API_PATH_PREFIX through it, so it agrees with the server on a value such
// as `/`.

/** The prefix when API_PATH_PREFIX is unset or holds nothing but slashes and spaces. */
export const DEFAULT_API_PREFIX = 'api'

/**
 * The prefix HTTP paths and WS request events live under: spaces and every outer slash trimmed
 * (`/v1/` → `v1`), `api` when nothing is left (``, `/`, `//`). There is no root-level API.
 */
export const normalizeApiPrefix = (raw: string | undefined): string => {
    const trimmed = (raw ?? '').trim().replace(/^\/+|\/+$/g, '')
    return trimmed === '' ? DEFAULT_API_PREFIX : trimmed
}
