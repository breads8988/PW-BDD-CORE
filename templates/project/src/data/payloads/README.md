# Fixed payloads

A payload that is **large and fixed** (a webhook body, a bulk-import file, a full API
response captured from a real run) goes here as a plain `.json` file, read with
`readFileSync` + `JSON.parse` — not hand-typed in TypeScript.

```ts
import { readFileSync } from 'node:fs';

const bulkImport = JSON.parse(readFileSync(new URL('./bulk-import.json', import.meta.url), 'utf8'));
```

A payload that is **small and varies per test** still goes through a factory in
`src/data/*.factory.ts` (default valid object + `overrides`), never a JSON file here.
