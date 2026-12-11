# API Playground

A developer tool for a [vibe-template](https://github.com/Blazheiko/vibe-template) core. It loads the route map
(`GET /<prefix>/doc/routes`) and shows every HTTP and WebSocket route with its middleware, limits and schemas. You can
call any route by hand, as one request or as a load run. Not meant for production.

Requirements: Node `^24.22.2` (`.nvmrc`), pnpm 9.

## Quick start

1. In the root of the core, start the backend with the route map on:

    ```bash
    APP_ENV=local DOC_PAGE=true CSRF_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174 make dev-backend
    ```

    Shell variables win over `packages/backend/.env`. The core serves `/doc/routes` only with `DOC_PAGE=true` and an
    explicit `APP_ENV` of `local`, `development` or `dev`; anywhere else `DOC_PAGE=true` stops its start. While the
    route is on, the core logs a warning. `CSRF_ALLOWED_ORIGINS` is needed for requests with a body (see
    [Requests with a body](#requests-with-a-body-csrf)).

2. Here:

    ```bash
    pnpm install
    cp .env.example .env.local   # only when a value differs from the defaults
    pnpm dev
    ```

3. Open `http://localhost:5174`.

### Another API prefix

The prefix is part of every URL, `/doc/routes` included, so both sides name it:

```bash
# the core
APP_ENV=local DOC_PAGE=true API_PATH_PREFIX=internal/v1 make dev-backend
# here
VITE_API_PATH_PREFIX=internal/v1 pnpm dev
```

## Settings

| Variable               | Default                 | Meaning                                                                                                                                                                                                                 |
| ---------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_BACKEND_ORIGIN`  | `http://localhost:3000` | Where `vite` and `vite preview` proxy `/<prefix>`, HTTP and WebSocket. Read by `vite.config.ts` only.                                                                                                                   |
| `VITE_API_PATH_PREFIX` | `api`                   | Must equal the core's `API_PATH_PREFIX`; it is the proxy rule and the prefix of every request.                                                                                                                          |
| `VITE_API_BASE_URL`    | empty                   | Direct requests to another origin, without the proxy. **Leave it empty**: the route map does not load this way (see below). The Settings dialog can set a base URL at run time, and that value wins over this variable. |

**One mode for HTTP and WebSocket.** The effective base URL (the one in Settings, else `VITE_API_BASE_URL`) decides
both:

- **empty, or this page's own origin** (`http://localhost:5174`): everything goes same-origin through the proxy, the
  WebSocket included
  (`ws://localhost:5174/<prefix>/websocket`). The `wsUrl` that a response of the core names is not followed: the core
  builds it from its `DOMAIN`, so it would bypass the proxy;
- **another origin:** requests go directly to that origin, and the WebSocket goes to the core's `wsUrl` (or to the base URL's
  `/<prefix>/websocket`).

The WS token is never in the URL: it is the `wsToken` of the response, in a field of its own.

**The route map loads only through the same-origin proxy.** The core answers `/doc/routes` without CORS headers, so
a page on another origin cannot read it, and `CORS_ALLOWED_ORIGINS` does not change that. Direct mode works for the
other routes only.

## Requests with a body (CSRF)

The proxy makes CORS irrelevant, but CSRF still applies. For `POST`, `PUT`, `PATCH` and `DELETE` the core checks:

- **the `Origin`.** The browser sends the playground's own (`http://localhost:5174`), and the proxy does not change
  it. In dev the core trusts only its `APP_URL` and `FRONTEND_URL`, which is why the start command sets
  `CSRF_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174`;
- **the `x-csrf-token` header.** Its value is the `csrfToken` of `GET /<prefix>/main/init`. The playground does not add
  it for you: call that route first, then put the value into the request headers or the global headers (Settings).

## Troubleshooting

| What you see                                       | Cause and fix                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Route map not found (404)"                        | Either the prefix is wrong or `/doc/routes` is off in the core. Wrong prefix: `VITE_API_PATH_PREFIX` differs from the core's `API_PATH_PREFIX`, and the 404 comes before any answer could say so. Route off: the core needs `DOC_PAGE=true` and `APP_ENV` `local` / `development` / `dev`.                                             |
| "An HTML page came instead of JSON"                | An SPA fallback answered with `index.html` and 200, not the API. Either the request missed the proxy rule, or it reached the core under a prefix the core does not serve: with `SERVE_STATIC=true` the core answers unknown paths with its SPA. Align `VITE_API_PATH_PREFIX` with the core's `API_PATH_PREFIX` and clear the base URL. |
| "Unsupported route map format version N"           | The core serves another format than this playground reads (version 1).                                                                                                                                                                                                                                                                 |
| "Invalid /doc/routes answer: `<path>`"             | The answer does not fit format 1. `<path>` is the first bad field, for example `httpRoutes[2].group[0].url`: the core changed the format without raising `version`.                                                                                                                                                                    |
| A yellow banner "The core serves the API prefix …" | The answer is fine but names another prefix than this build: set `VITE_API_PATH_PREFIX` to it.                                                                                                                                                                                                                                         |
| `POST` answers `403` with `code: csrf_invalid`     | `reason: origin_mismatch`: `http://localhost:5174` is not in the core's `CSRF_ALLOWED_ORIGINS`. `reason: token_mismatch`: `x-csrf-token` is missing or stale; take a new one from `GET /<prefix>/main/init`.                                                                                                                           |
| `Failed to fetch`                                  | The core is not running at `VITE_BACKEND_ORIGIN`, or Vite was not restarted after a change of the `.env` files: the proxy reads them at start.                                                                                                                                                                                         |

## Deployment

The playground is a local tool. `pnpm build` produces a static bundle with no proxy. Serve it only behind a reverse
proxy that serves the files and proxies `/<prefix>` (HTTP and WebSocket) to the core **from the same origin**.

A core dev server reachable from the internet shows its whole route map (URLs, middleware, schemas, limits) to anyone
who knows the address. Restrict `/<prefix>/doc/routes` there at the proxy (basic auth or an IP allowlist in Caddy /
Dokploy), and test HTTP and WebSocket through that same restriction.

## The route map format

`GET /<prefix>/doc/routes` answers `{ version: 1, pathPrefix, httpRoutes, wsRoutes }`. The format is described in
the core's documentation (backend → routing, "Response format (version 1)"). The client checks the whole answer
before using it (`src/utils/routes-doc.ts`).

The full path of a route is built like this:

- with a `contractPath`: `/<pathPrefix>/<contractPath>`, with no group prefixes, because the contract names the whole
  path;
- without one: `/<pathPrefix>/`, then the group prefixes, then its `url`.

`src/utils/__tests__/fixtures/routes-doc.v1.json` is a copy of the core's reference answer
(`packages/backend/src/vendor/utils/routing/__fixtures__/routes-doc.v1.json`). When the core changes that file, copy it
here and keep `routes-doc.spec.ts` green. A new `version` needs a client change.

## Compatibility

Imported from vibe-template `dev` @ `c0e6078ccc0e7dce6c6394a04f8828f86937aa7b` (feat-423). The playground works with
a core from that commit on. Older cores serve `/doc/routes` only with `APP_ENV=manual-test`, and their answer has no
`version`.

## Scripts

| Script                     | What it does                                                 |
| -------------------------- | ------------------------------------------------------------ |
| `pnpm dev`                 | Vite dev server on `:5174`, with the proxy                   |
| `pnpm build` / `preview`   | Type check and static build / serve the build with the proxy |
| `pnpm typecheck`           | `vue-tsc --build --force`                                    |
| `pnpm lint` / `lint:check` | ESLint with fixes / without                                  |
| `pnpm format:check`        | Prettier                                                     |
| `pnpm test`                | Vitest, then the `eslint-rules/` suite on `node:test`        |
| `pnpm check`               | All of the above, in order                                   |

Internal notes (ideas, not current behaviour): [`docs/ROADMAP.md`](./docs/ROADMAP.md),
[`docs/UI-UX-ANALYSIS.md`](./docs/UI-UX-ANALYSIS.md).
