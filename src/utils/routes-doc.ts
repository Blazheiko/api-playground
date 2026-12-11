// The route map of the core, `GET /<prefix>/doc/routes`, format version 1: a copy of the types of
// vibe-template `packages/backend/src/vendor/utils/routing/serialize-routes.ts`, described in its
// documentation (backend/routing, "Формат відповіді (версія 1)" / "Response format (version 1)").
// The whole answer is checked before the store sees it: a broken answer is an error with the path
// of its first bad field, never an empty catalogue.

import { normalizeApiPrefix } from '@/utils/api-prefix'
import { parseJson } from '@/utils/json'

export const ROUTES_DOC_VERSION = 1

export interface RouteDocRateLimit {
    windowMs: number
    maxRequests: number
}

export interface RouteDocSchemaField {
    name: string
    type: string
    required: boolean
}

export interface RouteDocSchema {
    expression: string
    fields: RouteDocSchemaField[]
    jsonSchema?: unknown
}

export interface RouteDocBodyLimit {
    kind: string
    maxBytes: number
}

export interface RouteDocRoute {
    /** As declared; without `contractPath`, relative to the groups. */
    url: string
    /** get, post, put, patch, del…; `ws` for a WS route. */
    method: string
    description?: string
    /** A contract route: its whole path under the API prefix, the group prefix included. */
    contractPath?: string
    middlewares: string[]
    rateLimit?: RouteDocRateLimit
    groupRateLimit?: RouteDocRateLimit
    inputSchema?: RouteDocSchema
    querySchema?: RouteDocSchema
    outputSchema?: RouteDocSchema
    bodyLimits?: RouteDocBodyLimit[]
}

export interface RouteDocGroup {
    prefix: string
    description?: string
    middlewares: string[]
    rateLimit?: RouteDocRateLimit
    group: RouteDocNode[]
}

export type RouteDocNode = RouteDocGroup | RouteDocRoute

export interface RoutesDoc {
    version: typeof ROUTES_DOC_VERSION
    pathPrefix: string
    httpRoutes: RouteDocNode[]
    wsRoutes: RouteDocNode[]
}

export const isRouteDocGroup = (node: RouteDocNode): node is RouteDocGroup => 'group' in node

/** The path of the first field that does not fit the format, or null. */
type Check = (value: unknown, path: string) => string | null

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const isString: Check = (value, path) => (typeof value === 'string' ? null : path)
const isNumber: Check = (value, path) =>
    typeof value === 'number' && Number.isFinite(value) ? null : path
const isBoolean: Check = (value, path) => (typeof value === 'boolean' ? null : path)

const arrayOf =
    (item: Check): Check =>
    (value, path) => {
        if (!Array.isArray(value)) return path
        for (const [index, element] of value.entries()) {
            const bad = item(element, `${path}[${String(index)}]`)
            if (bad !== null) return bad
        }
        return null
    }

/** An object with these fields; an `optional` field may be missing, never of another type. */
const objectOf =
    (required: Record<string, Check>, optional: Record<string, Check> = {}): Check =>
    (value, path) => {
        if (!isRecord(value)) return path
        for (const [key, check] of Object.entries(required)) {
            const bad = check(value[key], `${path}.${key}`)
            if (bad !== null) return bad
        }
        for (const [key, check] of Object.entries(optional)) {
            if (value[key] === undefined) continue
            const bad = check(value[key], `${path}.${key}`)
            if (bad !== null) return bad
        }
        return null
    }

const rateLimit = objectOf({ windowMs: isNumber, maxRequests: isNumber })
const schema = objectOf(
    {
        expression: isString,
        fields: arrayOf(objectOf({ name: isString, type: isString, required: isBoolean })),
    },
    { jsonSchema: () => null },
)
const strings = arrayOf(isString)

const route = objectOf(
    { url: isString, method: isString, middlewares: strings },
    {
        description: isString,
        contractPath: isString,
        rateLimit,
        groupRateLimit: rateLimit,
        inputSchema: schema,
        querySchema: schema,
        outputSchema: schema,
        bodyLimits: arrayOf(objectOf({ kind: isString, maxBytes: isNumber })),
    },
)

const node: Check = (value, path) => {
    if (isRecord(value) && 'group' in value) {
        return objectOf(
            { prefix: isString, middlewares: strings, group: arrayOf(node) },
            { description: isString, rateLimit },
        )(value, path)
    }
    return route(value, path)
}

const doc = objectOf({
    version: isNumber,
    pathPrefix: isString,
    httpRoutes: arrayOf(node),
    wsRoutes: arrayOf(node),
})

/** The path (`httpRoutes[2].group[0].url`) of the first field that breaks format 1, or null. */
export const findRoutesDocProblem = (value: unknown): string | null => {
    const bad = doc(value, '$')
    return bad === null ? null : bad.replace(/^\$\.?/, '') || '(the whole answer)'
}

export type RoutesDocResult =
    { ok: true; doc: RoutesDoc; prefixWarning: string | null } | { ok: false; error: string }

/** What `readRoutesDoc` needs of a fetch Response. */
export interface RoutesDocResponse {
    status: number
    ok: boolean
    headers: { get: (name: string) => string | null }
    text: () => Promise<string>
}

export const NOT_FOUND_MESSAGE =
    'Route map not found (404): either the API prefix is wrong (VITE_API_PATH_PREFIX must equal the core API_PATH_PREFIX) or /doc/routes is off in the core (it needs DOC_PAGE=true and APP_ENV local, development or dev).'

export const HTML_MESSAGE =
    'An HTML page came instead of JSON: an SPA fallback answered, not the API. Either the request missed the proxy rule, or it reached the core under a prefix the core does not serve (with SERVE_STATIC=true the core answers unknown paths with its SPA). Check that VITE_API_PATH_PREFIX equals the core API_PATH_PREFIX and that baseUrl is empty (the route map loads only through the same-origin proxy).'

/**
 * Reads the answer of `/doc/routes`: the error a person can act on (404, an HTML page, another
 * version, a broken structure) or the checked document, with a warning when the core serves
 * another prefix than the one configured here.
 */
export const readRoutesDoc = async (
    response: RoutesDocResponse,
    configuredPrefix: string,
): Promise<RoutesDocResult> => {
    if (response.status === 404) return { ok: false, error: NOT_FOUND_MESSAGE }
    if (!response.ok) {
        return { ok: false, error: `The route map answered HTTP ${String(response.status)}.` }
    }

    const body = await response.text()
    const contentType = response.headers.get('content-type') ?? ''
    // Before JSON.parse: an index.html with 200 is a routing problem, not a parse error.
    if (!contentType.toLowerCase().includes('json') || body.trimStart().startsWith('<')) {
        return { ok: false, error: HTML_MESSAGE }
    }

    const value = parseJson(body)
    if (value === undefined) {
        return { ok: false, error: 'Invalid /doc/routes answer: the body is not JSON.' }
    }
    if (
        isRecord(value) &&
        typeof value.version === 'number' &&
        value.version !== ROUTES_DOC_VERSION
    ) {
        return {
            ok: false,
            error: `Unsupported route map format version ${String(value.version)}; this playground supports version ${String(ROUTES_DOC_VERSION)}.`,
        }
    }
    const problem = findRoutesDocProblem(value)
    if (problem !== null) {
        return { ok: false, error: `Invalid /doc/routes answer: ${problem}` }
    }

    // findRoutesDocProblem has checked every field of RoutesDoc, version 1 included.
    const checked = value as unknown as RoutesDoc
    const served = normalizeApiPrefix(checked.pathPrefix)
    const configured = normalizeApiPrefix(configuredPrefix)
    return {
        ok: true,
        doc: checked,
        prefixWarning:
            served === configured
                ? null
                : `The core serves the API prefix "${served}", this playground is configured for "${configured}": set VITE_API_PATH_PREFIX=${served}.`,
    }
}
