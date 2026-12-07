# @breads8988/pw-core

Shared core for Playwright Test + playwright-bdd projects: project config, login per role,
fixtures, UI components driven by a swappable UI profile, and a typed API client.

Private package on GitHub Packages: add `@breads8988:registry=https://npm.pkg.github.com` to the
project's `.npmrc` and a token with `read:packages` to your user config.

```bash
pnpm add -D @breads8988/pw-core @playwright/test playwright-bdd zod
```

```ts
// project.config.ts
import { defineProject } from '@breads8988/pw-core';

export default defineProject({
  name: 'My project',
  envs: { dev: 'https://dev.example.com' },
  roles: ['admin', 'user'],
  login: { type: 'ui', path: '/login', userLabel: 'Email', passwordLabel: 'Password', submitButton: 'Sign in' },
});

// playwright.config.ts
import { createConfig } from '@breads8988/pw-core';
import project from './project.config';

export default createConfig(project);
```

| Area | Exports |
| --- | --- |
| UI | `UiProfile`, `defaultProfile`, `defineProfile`, `nativeSelect`, `labelText`, `Form`, `Table`, `Alert`, `BasePage`, `step` |
| Project | `defineProject`, `createConfig`, `registerAuthSetup`, `loginWithUi`, `loginWithApi` |
| Fixtures | `createTest`, `resolveRole`, `authFileFor`, `withCleanup`, `need` |
| API | `ApiClient`, `ApiError`, `urlPath`, `RequestOptions` |

Start a new project from the template and read the full guide in the
[repository](https://github.com/breads8988/PW-BDD-CORE#readme).
