import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
    HTML_MESSAGE,
    NOT_FOUND_MESSAGE,
    findRoutesDocProblem,
    readRoutesDoc,
    type RoutesDocResponse,
} from '../routes-doc'

// The reference answer of the core, copied from vibe-template
// packages/backend/src/vendor/utils/routing/__fixtures__/routes-doc.v1.json @ c0e6078c. A format
// change in the core changes that file; copy it here and keep this suite green.
const FIXTURE_TEXT = readFileSync(new URL('./fixtures/routes-doc.v1.json', import.meta.url), 'utf8')
const fixture = (): Record<string, unknown> => JSON.parse(FIXTURE_TEXT)

const respond = (
    body: string,
    { status = 200, contentType = 'application/json' } = {},
): RoutesDocResponse => ({
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (name) => (name.toLowerCase() === 'content-type' ? contentType : null) },
    text: () => Promise.resolve(body),
})

describe('the reference answer v1', () => {
    it('passes the guard', () => {
        expect(findRoutesDocProblem(fixture())).toBeNull()
    })

    it('is read as a document without a warning under its own prefix', async () => {
        const result = await readRoutesDoc(respond(FIXTURE_TEXT), 'api')
        expect(result).toMatchObject({ ok: true, prefixWarning: null })
    })

    it('warns when the core serves another prefix than the configured one', async () => {
        const result = await readRoutesDoc(respond(FIXTURE_TEXT), 'internal/v1')
        expect(result.ok && result.prefixWarning).toContain('VITE_API_PATH_PREFIX=api')
    })
})

describe('a broken answer is an error, not an empty catalogue', () => {
    const broken = (mutate: (doc: Record<string, unknown>) => void): string => {
        const doc = fixture()
        mutate(doc)
        return JSON.stringify(doc)
    }

    it('a missing array names the field', async () => {
        const result = await readRoutesDoc(respond(broken((doc) => delete doc.wsRoutes)), 'api')
        expect(result).toEqual({ ok: false, error: 'Invalid /doc/routes answer: wsRoutes' })
    })

    it('a node without url names the path of that node', async () => {
        const body = broken((doc) => {
            const groups = doc.httpRoutes as { group: Record<string, unknown>[] }[]
            delete groups[0]!.group[1]!.url
        })
        const result = await readRoutesDoc(respond(body), 'api')
        expect(result).toEqual({
            ok: false,
            error: 'Invalid /doc/routes answer: httpRoutes[0].group[1].url',
        })
    })

    it('another version is refused by number', async () => {
        const result = await readRoutesDoc(respond(broken((doc) => (doc.version = 2))), 'api')
        expect(result).toEqual({
            ok: false,
            error: 'Unsupported route map format version 2; this playground supports version 1.',
        })
    })

    it('a missing version is a structure error', async () => {
        const result = await readRoutesDoc(respond(broken((doc) => delete doc.version)), 'api')
        expect(result).toEqual({ ok: false, error: 'Invalid /doc/routes answer: version' })
    })

    it('an HTML page with 200 is a proxy problem, found before JSON.parse', async () => {
        const html = '<!doctype html><html><body><div id="app"></div></body></html>'
        expect(await readRoutesDoc(respond(html, { contentType: 'text/html' }), 'api')).toEqual({
            ok: false,
            error: HTML_MESSAGE,
        })
        // Even when a server labels it JSON.
        expect(await readRoutesDoc(respond(html), 'api')).toEqual({
            ok: false,
            error: HTML_MESSAGE,
        })
    })

    it('404 names both causes: the prefix and DOC_PAGE / APP_ENV', async () => {
        const result = await readRoutesDoc(respond('{}', { status: 404 }), 'api')
        expect(result).toEqual({ ok: false, error: NOT_FOUND_MESSAGE })
        expect(NOT_FOUND_MESSAGE).toMatch(/VITE_API_PATH_PREFIX/)
        expect(NOT_FOUND_MESSAGE).toMatch(/DOC_PAGE=true/)
    })

    it('another status is named', async () => {
        expect(await readRoutesDoc(respond('', { status: 500 }), 'api')).toEqual({
            ok: false,
            error: 'The route map answered HTTP 500.',
        })
    })

    it('a body that is not JSON is named', async () => {
        expect(await readRoutesDoc(respond('{"version":'), 'api')).toEqual({
            ok: false,
            error: 'Invalid /doc/routes answer: the body is not JSON.',
        })
    })
})
