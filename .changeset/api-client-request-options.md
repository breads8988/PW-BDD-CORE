---
'@breads8988/pw-core': minor
'@breads8988/eslint-config': minor
---

`ApiClient`: `RequestOptions` (`params`, `headers`, `form`, `multipart`), passed straight through to
Playwright's own `request.fetch()`; and a `path('/orders/:id', { id })` helper that encodes each
param and throws on a missing one.

`@breads8988/eslint-config`: `projectLayers` now lets `data` import from `api` (and no longer the
other way round), so a factory can type its payload from the schema in `src/api/schemas.ts` instead
of a hand-written interface.
