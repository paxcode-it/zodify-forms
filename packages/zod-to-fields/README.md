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
framework, or with none. It also builds the state of the form and validates
what was submitted, in the browser or on the server.

| Function                          | What it does                                              |
| --------------------------------- | --------------------------------------------------------- |
| `describeSchema(schema)`          | The fields to render, as a tree of nodes.                 |
| `formValues(schema, values?)`     | The state to put in the controls.                         |
| `parseFormValues(schema, state)`  | Validates that state; returns typed data or field errors. |
| `parseFormData(schema, formData)` | The same for a submitted `FormData`, on the server.       |

`parseFormValuesAsync(schema, state)` and
`parseFormDataAsync(schema, formData)` do the same for schemas with async
checks.

- Field config lives in the schema, in Zod's own `.meta()`.
- Conditional fields come from `z.discriminatedUnion()`.
- No dependencies, about 5 kB gzipped, fully typed.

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

| Key            | Type                     | Effect                                                         |
| -------------- | ------------------------ | -------------------------------------------------------------- |
| `label`        | `string`                 | The node's `label`. Default: the key, made readable.           |
| `description`  | `string`                 | Help text. `.describe('...')` sets the same key.               |
| `placeholder`  | `string`                 | Passed through in `meta`.                                      |
| `hidden`       | `boolean`                | `true` leaves the field out of the result.                     |
| `optionLabels` | `Record<string, string>` | Labels for the options of an enum, by the text of their value. |

A hidden field has no node, so nothing is rendered for it, but its value is
not lost: `formValues` and `parseFormValues` carry it from the record you
edit to the parsed data. That makes it the place for an `id` or a version
number. The parent node lists such keys in `hiddenKeys`.

Options of an enum are labelled with a readable form of their name
(`'in_progress'` becomes `In progress`). Give your own with `optionLabels`;
options you leave out keep the default:

```ts
z.enum(['admin', 'user']).meta({
  optionLabels: { admin: 'Administrator' },
})
// options: [{ label: 'Administrator', value: 'admin' },
//           { label: 'User', value: 'user' }]
```

In a discriminated union, set `optionLabels` (and `label`) on the
discriminator literal of any variant: `type: z.literal('company').meta({
optionLabels: { company: 'Company (VAT payer)' } })`.

Every other key you set is passed through unchanged in `node.meta`, so you can
carry your own options (for example `.meta({ component: 'textarea' })`).

Without metadata, a label is derived from the key: `firstName`, `first_name`
and `first-name` all become `First name`.

## Field nodes

Every node has these properties:

| Property       | Type      | Meaning                                                                                                             |
| -------------- | --------- | ------------------------------------------------------------------------------------------------------------------- |
| `kind`         | `string`  | Which node this is. Narrow on it with `switch`.                                                                     |
| `key`          | `string`  | Key in the parent object. `'*'` for an array element.                                                               |
| `path`         | `string`  | Dot path from the root: `'address.city'`, `'tags.*.name'`.                                                          |
| `label`        | `string`  | `meta.label`, else `meta.title`, else the readable key.                                                             |
| `required`     | `boolean` | `false` if the field is optional, nullable or has a default.                                                        |
| `nullable`     | `boolean` | `true` if the field accepts `null`.                                                                                 |
| `defaultValue` | `unknown` | From `.default()` or `.prefault()`. Absent if there is none. A default given as a function is called on every read. |
| `meta`         | `object`  | The metadata of the field.                                                                                          |

Each kind adds its own properties:

| `kind`    | Schemas                                               | Extra properties                                              |
| --------- | ----------------------------------------------------- | ------------------------------------------------------------- |
| `string`  | `z.string()`, `z.email()`, `z.url()`, `z.uuid()`, ... | `format?`, `minLength?`, `maxLength?`                         |
| `number`  | `z.number()`, `z.int()`, `z.coerce.number()`          | `int`, `min?`, `max?` (inclusive limits only)                 |
| `boolean` | `z.boolean()`, `z.literal(true)`                      | none                                                          |
| `date`    | `z.date()`, `z.iso.date()`, `z.iso.datetime()`        | `format`: `'date'` (a `Date`), `'iso-date'`, `'iso-datetime'` |
| `file`    | `z.file()`                                            | `accept?` (MIME types), `minSize?`, `maxSize?` (bytes)        |
| `enum`    | `z.enum()`, `z.literal()`, unions of literals         | `options: { label, value }[]`                                 |
| `object`  | `z.object()`, `a.and(b)` of two objects               | `fields: FieldNode[]`, `hiddenKeys?`                          |
| `array`   | `z.array()`                                           | `element: FieldNode`, `minItems?`, `maxItems?`                |
| `union`   | `z.discriminatedUnion()`                              | `discriminator: EnumNode`, `variants: { value, fields }[]`    |

A literal of strings and numbers is an `enum`; `z.literal(true)` is a
`boolean`, a checkbox that has to be checked. An `'iso-datetime'` node also
has `precision` and `local` when they were given to `z.iso.datetime()`.

Wrappers are looked through, so `z.string().optional()` is still a `string`
node: `.optional()`, `.nullable()`, `.nullish()`, `.default()`, `.prefault()`,
`.catch()`, `.readonly()`, `.refine()`, `.transform()`, `.pipe()`,
`z.preprocess()` and `z.lazy()`.

All node types are exported: `FieldNode`, `StringNode`, `NumberNode`,
`BooleanNode`, `DateNode`, `FileNode`, `EnumNode`, `ObjectNode`, `ArrayNode`,
`UnionNode`, `UnionVariant`, `FieldOption`, `FieldMeta`.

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

When the union is optional, so is its discriminator
(`discriminator.required` is `false`): render an empty choice, and a form
that leaves it on that choice submits no value for the union.

Fields that every variant shares go in an intersection with the union. The
result is still one `union` node, with the shared fields in every variant:

```ts
const schema = z
  .object({ email: z.email() })
  .and(
    z.discriminatedUnion('type', [
      z.object({ type: z.literal('personal') }),
      z.object({ type: z.literal('company'), taxId: z.string() }),
    ])
  )

describeSchema(schema).variants
// [{ value: 'personal', fields: [email] },
//  { value: 'company', fields: [email, taxId] }]
```

An intersection of two objects is one `object` node with the fields of both.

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

## Form state and validation

`formValues` builds the state of a form, and `parseFormValues` validates it
with the same schema.

```ts
import { z } from 'zod'
import { formValues, parseFormValues } from 'zod-to-fields'

const schema = z.object({
  email: z.email(),
  age: z.number().min(18).optional(),
  role: z.enum(['admin', 'user']).default('user'),
})

formValues(schema)
// { email: '', age: '', role: 'user' }

formValues(schema, { email: 'jane@example.com', age: 30 }) // editing a record
// { email: 'jane@example.com', age: '30', role: 'user' }

parseFormValues(schema, { email: 'jane@example.com', age: '30', role: 'user' })
// { success: true, data: { email: 'jane@example.com', age: 30, role: 'user' } }

parseFormValues(schema, { email: 'nope', age: '12', role: 'user' })
// {
//   success: false,
//   errors: {
//     email: 'Invalid email address',
//     age: 'Too small: expected number to be >=18',
//   },
//   issues: [...], // every Zod issue
// }
```

What the state holds for each kind of field:

| `kind`                     | State                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `string`, `number`, `date` | The text of the `<input>`: `''` when empty, `'30'` for 30.                                                 |
| `boolean`                  | `true` or `false`.                                                                                         |
| `file`                     | The `File`, or `undefined`.                                                                                |
| `enum`                     | The `value` of the selected option, or its text (`'2'` for 2). A required enum starts on its first option. |
| `object`                   | An object with the state of each field.                                                                    |
| `array`                    | An array with the state of each item. Starts empty.                                                        |
| `union`                    | An object with the discriminator and the fields of its variant.                                            |

Inputs keep text on purpose: a number field can hold `'1.'` while the user is
still typing. `parseFormValues` converts on submit: an empty input becomes
`undefined` (`null` for a nullable field), so optional fields can stay blank,
and an optional object that was left untouched (empty, or still on its
defaults and first options) becomes `undefined` as a whole. A number field
reads decimal numbers (`12`, `-1.5`, `1e3`); other text, such as `0x10`, is
reported as invalid.

Dates follow the browser's inputs. A `z.date()` field is a calendar day: it
is shown and read as a day in UTC, the way `input.valueAsDate` works, and
the time of an existing `Date` is not kept. Use `z.iso.datetime()` for a
moment in time: it is shown in local time and parsed back to an ISO string
with the precision the schema asks for.

A control that does not work with text, such as a slider or a date picker,
may write the value itself (a number, a `Date`); values that are not text are
validated as they are.

A required field that was left empty gets the message `Required` in place
of Zod's "expected string, received undefined". Change it with a third
argument, `parseFormValues(schema, state, { requiredMessage: '...' })`, or
per field on the schema with `z.string({ error: '...' })`, which wins. The
message of `.min(1, '...')` is not used for an empty input, because an empty
input is no value at all, not an empty string.

A field with `.default()` cannot be submitted empty: Zod fills the default
in. A default given as a function, such as `.default(() => new Date())`, is
called for every form that `formValues` builds. In an optional object, a
field with such a computed default does not count as filled in: the object
is still "untouched" until another of its fields is.

`data` is typed as the output of the schema. `errors` maps the dot path of
each invalid field (`'tags.0.name'`) to its first message; issues of the form
as a whole (for example from `.refine()` on the root) are under `''`.

`formValues` also accepts a node from `describeSchema`, for the two cases
where part of the state has to be built:

```ts
// A new row for an array.
rows.push(formValues(arrayNode.element))

// A union after the user picked another variant.
state.account = formValues(unionNode, { type: 'company' })
```

## Reading a submitted form on the server

`parseFormData` does the same for `FormData` or `URLSearchParams`, for
example in a server action or a route handler. Give each control the dot path
of its field as `name`:

```html
<input name="email" />
<input name="address.city" />
<input name="tags.0.name" />          <!-- rows of an array, by index -->
<input name="newsletter" type="checkbox" />
<select name="account.type">...</select>
<input name="sizes" type="checkbox" value="s" />  <!-- or one repeated name -->
<input name="sizes" type="checkbox" value="m" />
```

```ts
import { parseFormData } from 'zod-to-fields'

async function signUp(formData: FormData) {
  const result = parseFormData(schema, formData)

  if (!result.success) return { errors: result.errors }

  await save(result.data)
}
```

- A checkbox that is not in the data is `false`. A hidden input with the
  same name and `value="false"` in front of the checkbox works too, which is
  how a checkbox in an array row keeps its place. A boolean discriminator
  can be a checkbox as well.
- Hidden fields are read from `<input type="hidden">` as text, so only
  string fields can be carried this way.
- Row indexes may have gaps, as they do after a row was removed in the
  browser: `tags.0` and `tags.2` are read as two rows, in that order, and a
  message for the second one is reported under the posted name,
  `tags.2.name`, so it can be shown next to its input.
- A `z.file()` field reads the `File` of `<input type="file">`; an input
  with no file chosen is no value. `z.array(z.file())` reads every file of
  `<input type="file" multiple>`.
- A key that contains a dot cannot be addressed by name.
- Options are matched by the text of their value, so `<option value="2">`
  gives the number `2` for a numeric enum, and `value="true"` the boolean
  `true` for a boolean discriminator.
- Names that are not in the schema are ignored.
- `z.iso.datetime()` fields read the text of a `datetime-local` input in the
  time zone of the machine that parses it.

### Schemas with async checks

A schema with an async `.refine()` or `.transform()` needs the async
functions. They take the same arguments and return a promise of the same
result:

```ts
import { parseFormDataAsync, parseFormValuesAsync } from 'zod-to-fields'

const schema = z.object({
  email: z.email().refine(async email => !(await isTaken(email)), {
    error: 'Already registered',
  }),
})

await parseFormValuesAsync(schema, { email: 'taken@example.com' })
// { success: false, errors: { email: 'Already registered' }, issues: [...] }

await parseFormDataAsync(schema, formData) // on the server
```

`parseFormValues` and `parseFormData` throw for such a schema, with a
message that names the function to use.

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
    case 'file':
      return input(node, 'file')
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
| An intersection of anything but objects and one union       | `Unsupported intersection at "value"`                                  |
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
