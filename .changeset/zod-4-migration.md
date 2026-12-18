---
"zod-to-fields": minor
---

Migrate to Zod 4.

**Breaking changes**

- Requires Zod 4 schemas: `zod@^4`, or `zod@^3.25` with schemas imported from `zod/v4`. Zod 3 schemas throw a descriptive error.
- The package is ESM-only and requires Node.js 22 or newer.
- `z.object(shape, { description })` is no longer read. Use `.describe()` or `.meta({ description })`.
- `generateFields(schema, options)` now types `options` against `schema`.

**New**

- `zod/mini` schemas are supported.
- Fields wrapped in `.nullable()`, `.default()`, `.prefault()`, `.catch()`, `.readonly()`, `.transform()`, `.pipe()`, `z.preprocess()` and `z.lazy()` are resolved to their base type.
- Optional nested objects are expanded into nested fields.
- `z.enum({ ... })` object enums are supported.

**Fixes**

- Wrapped enums such as `z.enum([...]).optional()` render as a `select` with options instead of failing.
- Native enum selects now include `type: 'select'`, and numeric enums no longer list their reverse mappings as options.
- Option types for wrapped fields (for example `z.string().optional()`) no longer resolve to `never`.
- `checkIfFieldsOverlapWithSchema` no longer mutates the `schemaKeys` array passed to it.
- The published types resolve correctly (`types` is now the first export condition).
