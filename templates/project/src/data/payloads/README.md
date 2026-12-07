# Fixed payloads

A payload that is **large and fixed** (a webhook body, a bulk-import file, a full API
response captured from a real run) goes here as a plain `.json` file, read with
`readFileSync` + `JSON.parse` — not hand-typed in TypeScript.

Parse it through the matching schema in `src/api/schemas.ts`, same as any other payload — a `.json`
file is still untyped and unvalidated until it goes through `z.parse()`:

```ts
import { readFileSync } from 'node:fs';
import { NewOrderSchema } from '../../api/schemas';

const bulkImport = NewOrderSchema.parse(JSON.parse(readFileSync(new URL('./bulk-import.json', import.meta.url), 'utf8')));
```

A payload that is **small and varies per test** still goes through a factory in
`src/data/*.factory.ts` (default valid object + `overrides`), never a JSON file here.
