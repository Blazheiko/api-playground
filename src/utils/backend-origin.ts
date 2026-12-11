// Read by vite.config.ts: where the `vite` / `vite preview` proxy sends /<prefix>.

const DEFAULT_BACKEND_ORIGIN = 'http://localhost:3000'

/** VITE_BACKEND_ORIGIN as an origin (`http(s)://host[:port]`); anything else stops the config. */
export const resolveBackendOrigin = (raw: string | undefined): string => {
    const value = raw?.trim() ?? ''
    if (value === '') return DEFAULT_BACKEND_ORIGIN
    let url: URL
    try {
        url = new URL(value)
    } catch {
        throw new Error(
            `VITE_BACKEND_ORIGIN=${value}: expected an origin such as ${DEFAULT_BACKEND_ORIGIN}`,
        )
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error(`VITE_BACKEND_ORIGIN=${value}: expected http:// or https://`)
    }
    return url.origin
}
