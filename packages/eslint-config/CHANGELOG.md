# @breads8988/eslint-config

## 0.2.0

### Minor Changes

- aaea20b: `ApiClient`: `RequestOptions` (`params`, `headers`, `form`, `multipart`), passed straight through to
  Playwright's own `request.fetch()` — a `params` key set to `undefined` is left out, so a query
  filter stays optional. `urlPath('/orders/:id', { id })` builds a URL from a `:param` template:
  encodes each value, throws on a missing or an unused param, and leaves a port in an absolute URL
  alone. `send()` now throws if a JSON body is given together with `form` or `multipart`, and merges
  headers case-insensitively, so a per-request override replaces the client's own header regardless
  of casing.
  
  **Breaking for `@breads8988/eslint-config`'s `projectLayers`:** `src/api/schemas.ts` is now its own
  layer (`schemas`), separate from the rest of `src/api/**`. `data` may import from `schemas` only
  (not the rest of `api`); `api` may import from `schemas` too, but `data` and `api` no longer depend
  on each other in either direction. A project that had `api` importing a type from `src/data/*.factory.ts`
  (the old allowed direction) needs to move that type into `src/api/schemas.ts` instead, and have the
  factory import it from there. Still a `minor` bump (both packages are pre-1.0), but note this before
  upgrading `@breads8988/eslint-config` on an existing project.

## 0.1.0

### Minor Changes

- a171f2c: First release: UiProfile and components, defineProject / createConfig, auth setup per role, createTest, withCleanup, ApiClient, and the shared ESLint rules with layered imports.
