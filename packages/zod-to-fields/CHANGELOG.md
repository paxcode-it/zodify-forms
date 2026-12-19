# zod-to-fields

## 0.2.0

### Minor Changes

- [#2](https://github.com/paxcode-it/zodify-forms/pull/2) [`b28a0e1`](https://github.com/paxcode-it/zodify-forms/commit/b28a0e1d76e00c71e99cd8dbe21ad0f686bc7bde) Thanks [@wojtekKrol](https://github.com/wojtekKrol)! - Rewritten for Zod 4 around `describeSchema`, with helpers for form state and validation.

  **New**
  - `describeSchema(schema)` returns a tree of field nodes. Each node has a `kind` (`string`, `number`, `boolean`, `date`, `enum`, `object`, `array` or `union`), its `key`, `path`, `label`, `required`, `nullable`, `defaultValue` and `meta`, plus what the kind needs: enum `options`, string and date `format`, and the limits set with `.min()`, `.max()` and `.length()`.
  - Conditional fields: `z.discriminatedUnion()` becomes a `union` node with the discriminator field and the fields of every variant.
  - Arrays (`z.array()`) and dates (`z.date()`, `z.iso.date()`, `z.iso.datetime()`) are supported.
  - Fields are configured in the schema with `.meta({ label, description, placeholder, hidden })`. The keys are typed, and any other key is passed through in `node.meta`.
  - A hidden field has no node, and its value is carried by `formValues` and `parseFormValues`, so an `id` survives an edit form. The parent node lists such keys in `hiddenKeys`.
  - `z.literal(true)` is a `boolean` node: a checkbox that has to be checked.
  - `zod/mini` schemas are supported.
  - Wrapped fields (`.optional()`, `.nullable()`, `.default()`, `.prefault()`, `.catch()`, `.readonly()`, `.transform()`, `.pipe()`, `z.preprocess()`, `z.lazy()`) are described by their underlying type.
  - Errors name the path of the field and how to fix it.
  - `formValues(schema, values?)` builds the state of a form: text for inputs, booleans for checkboxes, option values for selects, nested for objects, arrays and unions.
  - `parseFormValues(schema, state)` converts that state and validates it with the schema. It returns `{ success: true, data }` typed as the output of the schema, or `{ success: false, errors, issues }` with the first message of every invalid field by dot path.
  - A required field that was left empty is reported as `Required` in place of Zod's "expected string, received undefined". The text can be changed with the `requiredMessage` option; a message set on the schema wins.
  - `parseFormData(schema, formData)` does the same for a submitted `FormData` or `URLSearchParams`, for server actions and route handlers.
  - An optional object that was left untouched and an optional discriminated union with no variant chosen are submitted as no value.

  **Breaking changes**
  - The 0.1 API is removed: `createOptions`, `generateFields`, `handleFieldValue`, `zodKeys`, `unwrapZodType`, `checkIfFieldsOverlapWithSchema`, the field type guards, the `ztf` namespace and the default export. See "Migrating from 0.1" in the README.
  - Requires Zod 4 schemas: `zod@^4`, or `zod@^3.25` with schemas imported from `zod/v4`. Zod 3 schemas throw a descriptive error.
  - The package is ESM-only and requires Node.js 22 or newer.
  - `validator` and `@types/react` are no longer needed. The package has no dependencies besides the `zod` peer.
