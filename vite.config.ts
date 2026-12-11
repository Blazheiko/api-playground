import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

import { normalizeApiPrefix } from './src/utils/api-prefix'
import { resolveBackendOrigin } from './src/utils/backend-origin'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
    // The shell wins over the .env files, as in Vite itself.
    const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }
    const backendOrigin = resolveBackendOrigin(env.VITE_BACKEND_ORIGIN)
    // The core's API_PATH_PREFIX: the proxy key here, and the prefix the bundle builds URLs with.
    const prefix = normalizeApiPrefix(env.VITE_API_PATH_PREFIX)
    process.env.VITE_API_PATH_PREFIX = prefix
    // The same-origin proxy of `vite` and `vite preview`; a static build has none (README).
    const proxy = {
        // Covers HTTP and the WS endpoint `/<prefix>/websocket`.
        [`/${prefix}`]: { target: backendOrigin, changeOrigin: true, ws: true },
    }
    return {
        // The minifier drops these calls from the production bundle; dev keeps its logs. warn and
        // error stay.
        esbuild: { pure: ['console.log', 'console.info', 'console.debug', 'console.trace'] },
        plugins: [vue(), vueDevTools()],
        resolve: {
            alias: {
                '@': fileURLToPath(new URL('./src', import.meta.url)),
            },
        },
        server: { port: 5174, proxy },
        preview: { port: 5174, proxy },
    }
})
