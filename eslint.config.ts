import { globalIgnores } from 'eslint/config'
import {
    configureVueProject,
    defineConfigWithVueTs,
    vueTsConfigs,
} from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginVitest from '@vitest/eslint-plugin'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import noJsonParseCast from './eslint-rules/no-json-parse-cast.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))

// The type-aware presets scan .vue files from rootDir (default: cwd).
configureVueProject({ rootDir: __dirname })

export default defineConfigWithVueTs(
    // A disable directive that no longer suppresses anything (or names an unknown rule) fails.
    { linterOptions: { reportUnusedDisableDirectives: 'error' } },
    {
        name: 'app/files-to-lint',
        files: ['**/*.{ts,mts,tsx,vue}'],
    },

    // eslint-rules/ is plain JavaScript checked by its own node:test suite.
    globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**', '**/*.js', 'eslint-rules/**']),

    {
        languageOptions: {
            parserOptions: {
                projectService: true,
                extraFileExtensions: ['.vue'],
                tsconfigRootDir: __dirname,
            },
        },
    },

    pluginVue.configs['flat/essential'],
    vueTsConfigs.strictTypeChecked,
    vueTsConfigs.stylisticTypeChecked,
    {
        // The same type-import and exhaustiveness rules as the core (vibe-template).
        files: ['**/*.{ts,mts,tsx,vue}'],
        rules: {
            '@typescript-eslint/switch-exhaustiveness-check': 'error',
            '@typescript-eslint/consistent-type-imports': [
                'error',
                { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
            ],
            '@typescript-eslint/consistent-type-exports': [
                'error',
                { fixMixedExportsWithInlineTypeSpecifier: true },
            ],
        },
    },
    {
        files: ['**/*.{ts,mts,tsx,vue}'],
        rules: {
            // Numbers in template literals format predictably.
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
            // `||` on primitives is deliberate: '' (empty setting), 0 (no HTTP status) and
            // false (no search match) fall through to the next value; `??` would not.
            '@typescript-eslint/prefer-nullish-coalescing': [
                'error',
                { ignorePrimitives: { string: true, number: true, boolean: true } },
            ],
        },
    },
    {
        // Tests: no-op mocks and assertions on fixtures the test has just created.
        files: ['src/**/__tests__/**'],
        rules: {
            '@typescript-eslint/no-empty-function': 'off',
            '@typescript-eslint/no-non-null-assertion': 'off',
        },
    },
    {
        files: ['eslint.config.ts'],
        languageOptions: {
            parserOptions: {
                projectService: true,
                allowDefaultProject: true,
                tsconfigRootDir: __dirname,
            },
        },
    },
    {
        // External JSON is parsed into `unknown` (parseJson of utils/json) and narrowed,
        // never cast: `JSON.parse(raw) as T` is banned outside tests (eslint-rules/).
        files: ['**/*.{ts,mts,tsx,vue}'],
        ignores: ['src/**/__tests__/**'],
        plugins: { 'json-boundary': { rules: { 'no-parse-cast': noJsonParseCast } } },
        rules: { 'json-boundary/no-parse-cast': 'error' },
    },
    {
        // A forgotten .only fails lint here too, not only the `test` script
        // (--allowOnly=false).
        files: ['src/**/__tests__/**'],
        plugins: { vitest: pluginVitest },
        rules: {
            'vitest/no-focused-tests': 'error',
            // A .skip or .todo shows in the lint output without failing it.
            'vitest/no-disabled-tests': 'warn',
            // A helper named expect* counts as an assertion (the same option as the backend).
            'vitest/expect-expect': [
                'error',
                { assertFunctionNames: ['expect', 'expect*', 'expectTypeOf'] },
            ],
            'vitest/no-identical-title': 'error',
            'vitest/no-conditional-expect': 'error',
        },
    },
    skipFormatting,
)
