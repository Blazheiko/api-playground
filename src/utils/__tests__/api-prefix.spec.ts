import { describe, expect, it } from 'vitest'

import { normalizeApiPrefix } from '../api-prefix'

// The same rule as the core's API_PATH_PREFIX.
describe('normalizeApiPrefix', () => {
    it.each([
        [undefined, 'api'],
        ['', 'api'],
        ['   ', 'api'],
        ['/', 'api'],
        ['///', 'api'],
        ['api', 'api'],
        [' /v1/ ', 'v1'],
        ['/v1/', 'v1'],
        ['v1', 'v1'],
        ['internal/v2', 'internal/v2'],
        ['/internal/v2/', 'internal/v2'],
    ])('%j → %j', (raw, expected) => {
        expect(normalizeApiPrefix(raw)).toBe(expected)
    })
})
