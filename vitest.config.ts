import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default defineConfig((env) =>
    mergeConfig(
        viteConfig(env),
        defineConfig({
            test: {
                fsModuleCachePath: fileURLToPath(
                    new URL('./node_modules/.vitest-cache', import.meta.url),
                ),
                // eslint-rules/*.test.mjs run under node:test (the `test` script), not here.
                include: ['src/**/*.{spec,test}.ts'],
                environment: 'node',
                // An unexpected console.error fails the test.
                setupFiles: ['./src/__tests__/console-error-guard.ts'],
                root: fileURLToPath(new URL('./', import.meta.url)),
            },
        }),
    ),
)
