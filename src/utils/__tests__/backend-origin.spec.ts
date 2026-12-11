import { describe, expect, it } from 'vitest'

import { resolveBackendOrigin } from '../backend-origin'

describe('resolveBackendOrigin (VITE_BACKEND_ORIGIN)', () => {
    it.each([undefined, '', '   '])('defaults to http://localhost:3000 for %j', (raw) => {
        expect(resolveBackendOrigin(raw)).toBe('http://localhost:3000')
    })

    it.each([
        ['http://127.0.0.1:3100', 'http://127.0.0.1:3100'],
        ['https://dev.example.test/', 'https://dev.example.test'],
        ['http://localhost:3000/api', 'http://localhost:3000'],
    ])('keeps only the origin of %s', (raw, origin) => {
        expect(resolveBackendOrigin(raw)).toBe(origin)
    })

    it.each(['localhost:3000', 'ws://localhost:3000', 'not a url'])('refuses %s', (raw) => {
        expect(() => resolveBackendOrigin(raw)).toThrow(/VITE_BACKEND_ORIGIN=/)
    })
})
