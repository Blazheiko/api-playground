/// <reference types="vite/client" />

// An undeclared VITE_* variable is a type error (code-issues item 62).
interface ViteTypeOptions {
    strictImportMetaEnv: unknown
}

interface ImportMetaEnv {
    /** Backend origin for direct requests; empty — same origin through the proxy. */
    readonly VITE_API_BASE_URL?: string
    /** The core's API_PATH_PREFIX (default `api`), normalized by vite.config.ts. */
    readonly VITE_API_PATH_PREFIX?: string
    /** The proxy target of `vite` / `vite preview`; read by vite.config.ts only. */
    readonly VITE_BACKEND_ORIGIN?: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}
