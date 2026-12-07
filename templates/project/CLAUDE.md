# Rules for this test project (read before writing code)

Stack: Playwright Test + playwright-bdd + TypeScript (strict) + Zod, on top of `@breads8988/pw-core`.
The core gives config, login, fixtures, components and the API client: use them, do not rewrite them.

## Files
- `project.config.ts`: environments, roles, login. The only place for project settings.
- `src/ui-profile.ts`: how this app's UI library finds and operates elements.
- `playwright.config.ts`: `createConfig(project)`; add overrides as a third argument only when needed.
- `src/setup/auth.setup.ts`: logs in once per role, saves `.auth/<role>.json`.

## Layers (ESLint enforces them: `pnpm lint` fails on a wrong import)
| Layer | Folder | May import |
| --- | --- | --- |
| steps | `src/steps` | fixtures, data |
| fixtures | `src/fixtures` | pages, components, api, data, schemas, config, profile |
| pages | `src/pages` | components, profile, config |
| components | `src/components` | profile |
| api | `src/api` | config, schemas |
| schemas | `src/api/schemas.ts` | nothing |
| data | `src/data` | schemas |
| tests | `tests` | fixtures, api, data, schemas, config |
| config | `project.config.ts`, `playwright.config.ts`, `src/config` | profile |

- Steps never import `@playwright/test`, pages or the API: they only call fixtures.
- Pages only do UI and never call the API. The API knows nothing about the UI.
- Only the config layer reads `process.env`.

## Pyramid
- Most business logic is tested through the API: `tests/api/*.spec.ts` (Playwright Test, no Gherkin).
- The UI covers a few critical flows: `features/**/*.feature`.
- Anything that can be tested through the API is not tested through the UI.

## Required
- Steps: Given/When/Then from `src/steps/bdd.ts`, at most ~5 lines, only fixtures. Follow `src/steps/order.steps.ts`.
- State between steps: only through `ctx`; read it with `need(ctx.orderId, 'orderId')`.
- `expect` comes from `src/fixtures`.
- New page: extend `BasePage`, follow `src/pages/order-detail.page.ts`. Declare fields, assign them in the constructor.
- Find elements through `this.ui` (field, button, dialog, message...) or the core components (`Form`, `Table`, `Alert`).
  If the app's markup differs, change `src/ui-profile.ts`, not the page.
- API: one class per area extending `ApiClient`; every response parsed with a schema in `src/api/schemas.ts`.
  `src/api/schemas.ts` holds both the request and the response schema — a payload's type always comes from
  there (`z.infer<...>`), never a hand-written interface. A path param is a parameter of the method
  (`urlPath('/api/orders/:id', { id })`, from `@breads8988/pw-core`); a query string is a typed object
  (`{ params: query }`); a form or file upload is `{ form: {...} }` / `{ multipart: {...} }` — see `RequestOptions`.
- Test data: factories in `src/data/*.factory.ts` (default valid object + `overrides`), typed from the schema
  in `src/api/schemas.ts`. `schemas.ts` is its own layer: `data` and `api` both depend on it for the payload
  type, but neither depends on the other — a factory never imports an `*.api.ts` class, and an `*.api.ts`
  class never imports a factory. A payload that is large and fixed (not meant to vary per test) is a `.json`
  file in `src/data/payloads/` instead of a factory; create data through the API in a Given step, with a
  `withCleanup` fixture.
- Gherkin: business language, 3-5 steps per scenario, Given is state, Then is an observable result.
- Login role: tag a feature, scenario or test with `@admin` / `@user` (the roles in `project.config.ts`).
  No role tag: logged out. Only one role tag per test.
- Descriptive names (`order`, `credentials`), not `o`, `c`.

## Forbidden
- `any`, `as` (except `as const`), `!`, `@ts-ignore`
- `waitForTimeout`, XPath, long CSS selectors, `nth()`
- `eslint-disable` without a reason: write `// eslint-disable-next-line rule -- reason`
- `expect(await locator.isVisible())`: use `await expect(locator).toBeVisible()`
- Locators, `page` or `request` used directly in a step
- `@only`, `@fail`; `@fixme` must reference a ticket

## Before reporting done
```
pnpm check
pnpm test:api
```
