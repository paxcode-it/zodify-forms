<h1 align="center">
    Zod To Fields
</h1>
<p align="center">
    <img src="https://raw.githubusercontent.com/paxcode-it/zodify-forms/main/packages/zod-to-fields/zod-to-fields.svg" alt="Logo" height="300" />
</p>

<p align="center">
    <a href="https://www.npmjs.com/package/zod-to-fields">
        <img src="https://img.shields.io/npm/l/zod-to-fields.svg" alt="License" />
    </a>
    <a href="https://npmjs.org/package/zod-to-fields">
        <img src="https://img.shields.io/npm/dm/zod-to-fields.svg" alt="Downloads" />
    </a>
    <a href="https://npmjs.org/package/zod-to-fields">
        <img src="https://img.shields.io/npm/v/zod-to-fields.svg" alt="Version" />
    </a>
    <a href="https://github.com/paxcode-it/zodify-forms/actions/workflows/ci.yml?query=branch%3Amain">
        <img src="https://img.shields.io/github/actions/workflow/status/paxcode-it/zodify-forms/ci.yml?branch=main" alt="Status" />
    </a>
</p>

`zod-to-fields` turns a [Zod 4](https://zod.dev) schema into a description of
the form fields it needs: one node per field, with its label, kind, options,
constraints, default value and metadata. You render the nodes with any
framework, or with none.

- One function: `describeSchema(schema)`.
- Field config lives in the schema, in Zod's own `.meta()`.
- Conditional fields come from `z.discriminatedUnion()`.
- No dependencies, about 3 kB gzipped, fully typed.

## Install

```bash
npm install zod-to-fields zod
```

Requires Zod 4 (`zod@^4`, or `zod@^3.25` with schemas imported from `zod/v4`).
`zod/mini` schemas work too. The package is ESM-only.

## Quick start

```ts
import { z } from 'zod'
import { describeSchema } from 'zod-to-fields'

const schema = z.object({
  email: z.email().meta({ label: 'E-mail', placeholder: 'you@example.com' }),
  age: z.number().int().min(18).optional(),
  role: z.enum(['admin', 'user']).default('user'),
})

const { fields } = describeSchema(schema)
```

`fields` is:

```ts
;[
  {
    kind: 'string',
    format: 'email',
    key: 'email',
    path: 'email',
    label: 'E-mail',
    required: true,
    nullable: false,
    meta: { label: 'E-mail', placeholder: 'you@example.com' },
  },
  {
    kind: 'number',
    int: true,
    min: 18,
    key: 'age',
    path: 'age',
    label: 'Age',
    required: false,
    nullable: false,
    meta: {},
  },
  {
    kind: 'enum',
    options: [
      { label: 'Admin', value: 'admin' },
      { label: 'User', value: 'user' },
    ],
    key: 'role',
    path: 'role',
    label: 'Role',
    required: false,
    nullable: false,
    defaultValue: 'user',
    meta: {},
  },
]
```

## Configuring fields

Use Zod's `.meta()` on the field. Importing `zod-to-fields` adds types for
these keys:

| Key           | Type      | Effect                                               |
| ------------- | --------- | ---------------------------------------------------- |
| `label`       | `string`  | The node's `label`. Default: the key, made readable. |
| `description` | `string`  | Help text. `.describe('...')` sets the same key.     |
| `placeholder` | `string`  | Passed through in `meta`.                            |
| `hidden`      | `boolean` | `true` leaves the field out of the result.           |

Every other key you set is passed through unchanged in `node.meta`, so you can
carry your own options (for example `.meta({ component: 'textarea' })`).

Without metadata, a label is derived from the key: `firstName`, `first_name`
and `first-name` all become `First name`.

## Field nodes

Every node has these properties:

| Property       | Type      | Meaning                                                      |
| -------------- | --------- | ------------------------------------------------------------ |
| `kind`         | `string`  | Which node this is. Narrow on it with `switch`.              |
| `key`          | `string`  | Key in the parent object. `'*'` for an array element.        |
| `path`         | `string`  | Dot path from the root: `'address.city'`, `'tags.*.name'`.   |
| `label`        | `string`  | `meta.label`, else `meta.title`, else the readable key.      |
| `required`     | `boolean` | `false` if the field is optional, nullable or has a default. |
| `nullable`     | `boolean` | `true` if the field accepts `null`.                          |
| `defaultValue` | `unknown` | From `.default()` or `.prefault()`. Absent if there is none. |
| `meta`         | `object`  | The metadata of the field.                                   |

Each kind adds its own properties:

| `kind`    | Schemas                                               | Extra properties                                              |
| --------- | ----------------------------------------------------- | ------------------------------------------------------------- |
| `string`  | `z.string()`, `z.email()`, `z.url()`, `z.uuid()`, ... | `format?`, `minLength?`, `maxLength?`                         |
| `number`  | `z.number()`, `z.int()`, `z.coerce.number()`          | `int`, `min?`, `max?` (inclusive limits only)                 |
| `boolean` | `z.boolean()`                                         | none                                                          |
| `date`    | `z.date()`, `z.iso.date()`, `z.iso.datetime()`        | `format`: `'date'` (a `Date`), `'iso-date'`, `'iso-datetime'` |
| `enum`    | `z.enum()`, `z.literal()`, unions of literals         | `options: { label, value }[]`                                 |
| `object`  | `z.object()`                                          | `fields: FieldNode[]`                                         |
| `array`   | `z.array()`                                           | `element: FieldNode`, `minItems?`, `maxItems?`                |
| `union`   | `z.discriminatedUnion()`                              | `discriminator: EnumNode`, `variants: { value, fields }[]`    |

Wrappers are looked through, so `z.string().optional()` is still a `string`
node: `.optional()`, `.nullable()`, `.nullish()`, `.default()`, `.prefault()`,
`.catch()`, `.readonly()`, `.refine()`, `.transform()`, `.pipe()`,
`z.preprocess()` and `z.lazy()`.

All node types are exported: `FieldNode`, `StringNode`, `NumberNode`,
`BooleanNode`, `DateNode`, `EnumNode`, `ObjectNode`, `ArrayNode`, `UnionNode`,
`UnionVariant`, `FieldOption`, `FieldMeta`.

## Conditional fields

Model fields that depend on another field as a discriminated union. The same
schema then decides both what is shown and what is valid.

```ts
const schema = z.object({
  name: z.string(),
  account: z.discriminatedUnion('type', [
    z.object({ type: z.literal('personal') }),
    z.object({ type: z.literal('company'), taxId: z.string() }),
  ]),
})

const account = describeSchema(schema).fields[1]
```

`account` is a `union` node:

```ts
{
  kind: 'union',
  key: 'account',
  path: 'account',
  label: 'Account',
  // The field that selects the variant.
  discriminator: {
    kind: 'enum',
    key: 'type',
    path: 'account.type',
    label: 'Type',
    options: [
      { label: 'Personal', value: 'personal' },
      { label: 'Company', value: 'company' },
    ],
    // ...
  },
  // Render the fields of the variant whose value is selected.
  variants: [
    { value: 'personal', fields: [] },
    {
      value: 'company',
      fields: [{ kind: 'string', key: 'taxId', path: 'account.taxId', /* ... */ }],
    },
  ],
  // ...
}
```

The discriminator can be a string, number or boolean literal. A boolean one
(`z.literal(true)` / `z.literal(false)`) is a natural fit for a checkbox that
reveals more fields. The root schema itself may be a discriminated union.

## Nested objects and arrays

```ts
const schema = z.object({
  address: z.object({ city: z.string() }),
  tags: z.array(z.object({ name: z.string() })).max(5),
})

const [address, tags] = describeSchema(schema).fields
// address: { kind: 'object', path: 'address',
//            fields: [{ kind: 'string', path: 'address.city', ... }] }
// tags:    { kind: 'array', path: 'tags', maxItems: 5,
//            element: { kind: 'object', key: '*', path: 'tags.*',
//                       fields: [{ kind: 'string', path: 'tags.*.name', ... }] } }
```

`element` describes one item. Replace `*` in a path with the item index to get
the path of a concrete item.

## Rendering

The nodes are plain data, so rendering is a `switch` on `kind`. This complete
example renders a form as an HTML string; the same structure works for React,
Vue, Svelte or any other renderer. The file is
[`examples/html.ts`](https://github.com/paxcode-it/zodify-forms/blob/main/packages/zod-to-fields/examples/html.ts)
and is tested in CI.

```ts
import type { ZodType } from 'zod'
import { describeSchema, type FieldNode } from 'zod-to-fields'

const escapeHtml = (value: unknown): string =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const input = (node: FieldNode, type: string): string => {
  const required = node.required ? ' required' : ''

  return `<label>${escapeHtml(node.label)} <input name="${escapeHtml(node.path)}" type="${type}"${required}></label>`
}

/** Fields of an object are siblings; a variant only applies for one value. */
const renderGroup = (node: FieldNode, separator: string): string => {
  if (node.kind === 'object') {
    return node.fields.map(renderField).join(separator)
  }

  if (node.kind === 'union') {
    const variants = node.variants.map(
      variant =>
        `<div data-when="${escapeHtml(variant.value)}">${variant.fields.map(renderField).join('')}</div>`
    )

    return [renderField(node.discriminator), ...variants].join(separator)
  }

  return renderField(node)
}

const renderField = (node: FieldNode): string => {
  switch (node.kind) {
    case 'string':
      return input(node, node.format === 'email' ? 'email' : 'text')
    case 'number':
      return input(node, 'number')
    case 'date':
      return input(
        node,
        node.format === 'iso-datetime' ? 'datetime-local' : 'date'
      )
    case 'boolean':
      return `<label><input name="${escapeHtml(node.path)}" type="checkbox"> ${escapeHtml(node.label)}</label>`
    case 'enum': {
      const options = node.options.map(
        option =>
          `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`
      )

      return `<label>${escapeHtml(node.label)} <select name="${escapeHtml(node.path)}">${options.join('')}</select></label>`
    }
    case 'array':
      // One row. A real form repeats it and replaces `*` with the row index.
      return `<fieldset><legend>${escapeHtml(node.label)}</legend>${renderGroup(node.element, '')}</fieldset>`
    case 'object':
    case 'union':
      return `<fieldset><legend>${escapeHtml(node.label)}</legend>${renderGroup(node, '')}</fieldset>`
  }
}

const renderForm = (schema: ZodType): string =>
  ['<form>', renderGroup(describeSchema(schema), '\n'), '</form>'].join('\n')
```

### React, Vue and Svelte

Complete, tested form components for React 19, Vue 3 and Svelte 5 are in
[`examples/`](https://github.com/paxcode-it/zodify-forms/tree/main/examples).
They render the same schema, with conditional fields, array rows and
validation messages.

## Errors

`describeSchema` throws an `Error` whose message names the field and the fix:

| Situation                                                   | Message starts with                                                    |
| ----------------------------------------------------------- | ---------------------------------------------------------------------- |
| A type with no field kind (`z.bigint()`, `z.record()`, ...) | `Unsupported Zod type "bigint" at "user.id".`                          |
| A union that is not discriminated                           | `Unsupported Zod type "union" at "value".`                             |
| The root is not an object or a discriminated union          | `describeSchema expects a z.object() or z.discriminatedUnion() schema` |
| An object that contains itself                              | `Recursive schema at "children.*"`                                     |
| A Zod 3 schema                                              | `zod-to-fields requires Zod 4 schemas`                                 |

To keep a field with an unsupported type in the schema but out of the result,
add `.meta({ hidden: true })` to it.

## Migrating from 0.1

Version 0.2 replaces the whole 0.1 API with `describeSchema`.

| 0.1                                                                                                                             | 0.2                                                    |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `generateFields(schema)`                                                                                                        | `describeSchema(schema).fields`                        |
| `createOptions(schema).withFieldOptions({...})`                                                                                 | `.meta({ label, placeholder, ... })` on the field      |
| `tag` / `type` on a field (`input`, `select`)                                                                                   | `kind` (`string`, `enum`, ...); you choose the element |
| Nested `{ [key]: { fields } }`                                                                                                  | An `object` node with `fields`                         |
| `zodKeys`, `unwrapZodType`, the field type guards, `checkIfFieldsOverlapWithSchema`, the `ztf` namespace and the default export | Removed. Narrow nodes on `kind` and read `path`.       |

Zod 3 schemas are no longer supported; stay on `zod-to-fields@0.1` for those.

## Contributing

See [CONTRIBUTING.md](https://github.com/paxcode-it/zodify-forms/blob/main/CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
