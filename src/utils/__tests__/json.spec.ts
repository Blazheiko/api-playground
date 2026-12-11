import { describe, expect, it } from 'vitest'

import { parseJson } from '../json'

// External JSON (storage, a response) is read into `unknown`; a broken entry is the same as a
// missing one, and the caller checks the shape before use.
describe('parseJson', () => {
    it('returns the parsed value', () => {
        expect(parseJson('{"a":1,"b":[true,null]}')).toEqual({ a: 1, b: [true, null] })
        expect(parseJson('"text"')).toBe('text')
    })

    it('keeps JSON null and numbers as values (the caller narrows them)', () => {
        expect(parseJson('null')).toBeNull()
        expect(parseJson('42')).toBe(42)
    })

    it.each(['', '{', '{"a":', 'undefined', "{'a':1}", 'NaN', '[1,]'])(
        'returns undefined for %j and never throws',
        (raw) => {
            expect(() => parseJson(raw)).not.toThrow()
            expect(parseJson(raw)).toBeUndefined()
        },
    )
})
