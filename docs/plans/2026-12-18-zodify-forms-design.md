# zodify-forms: design

Status: implemented on 2026-12-19, except row slots for arrays. Revised
2026-12-19 (AI-friendliness, slimmer core).

What was built differently from the text below, and why, is recorded in
[`../decisions.md`](../decisions.md). In short: every component is optional
and falls back to plain HTML (there is no separate `zodify-forms/html` entry),
validation goes through `parseFormValues` instead of `zodResolver`, field
components receive the field `node` instead of separate `options` and `meta`
props, array of enums uses a `multiselect` component, the layout keys are
`object`, `array`, `submit` and `formError`, and `form.Array` / `form.Append`
are not built yet. The package README is the reference for the real API.

## Goal

A headless React form generator: give it a Zod 4 schema and your own field
components, get a working, validated form. The difference from existing
schema-to-form libraries (for example AutoForm) is **typed field slots**: you
can place individual fields by hand in your own layout without giving up
generation, and field names, value types and component names are checked by
TypeScript.

## Decisions

| Topic            | Decision                                                                |
| ---------------- | ----------------------------------------------------------------------- |
| UI               | Headless. Users map field kinds to their own components.                |
| Default renderer | Unstyled, accessible plain HTML set under `zodify-forms/html`.          |
| Form state       | React Hook Form, validated with `zodResolver`.                          |
| Field config     | In the schema, through Zod 4 `.meta()`. Overridable at the slot.        |
| Conditionals     | `z.discriminatedUnion` only. No predicate functions in metadata.        |
| v1 scope         | string, number, boolean, enum, date, object, array, discriminated union |
| npm name         | `zodify-forms` (unscoped)                                               |
| Peer deps        | `react >=19`, `react-hook-form ^7.55`, `zod ^4`                         |

Out of scope for v1: server actions, multi-step forms, file inputs, async
field-level validation, other schema libraries.

## Packages

- **`zod-to-fields`** stays the framework-agnostic core. It gains
  `describeSchema(schema)`, which returns a normalized tree of field nodes and
  is its main API, next to `formValues`, `parseFormValues` and `parseFormData`
  for form state and validation (added 2026-12-19). The older `createOptions` / `generateFields` API, its
  type guards and the `@types/react` peer were removed (decided 2026-12-19).
- **`zodify-forms`** is the React layer. It depends on `zod-to-fields`,
  `react-hook-form` and `@hookform/resolvers`.

### Field node

```ts
type FieldNode =
  | LeafNode // string | number | boolean | enum | date
  | ({ kind: 'object'; fields: FieldNode[] } & NodeBase)
  | ({ kind: 'array'; element: FieldNode } & NodeBase)
  | ({ kind: 'union'; discriminator: LeafNode; variants: Variant[] } & NodeBase)

type Variant = {
  value: string | number | boolean
  label: string
  fields: FieldNode[]
}

type NodeBase = {
  key: string // 'city'
  path: string // 'address.city'; array elements use '*': 'tags.*.name'
  label: string // meta.label, or the humanized key
  required: boolean // false for optional, nullable and defaulted fields
  nullable: boolean
  defaultValue?: unknown // from .default() / .prefault()
  meta: FieldMeta // label, description, placeholder, component, hidden
}
```

`describeSchema` returns the root node (an object or a discriminated union).
Leaf nodes also carry what the component needs: `options` for enums, `format`
for strings (`email`, `url`, ...) and for dates (`date`, `iso-date`,
`iso-datetime`), and the simple constraints (`min`, `max`, `minLength`,
`maxLength`, `int`). An array of enums is a plain array node whose element is
an enum; the React layer renders it as a multi-select.

## Public API

### 1. Bind components once per app

```tsx
// forms.ts
import { createZodifyForms } from 'zodify-forms'

export const forms = createZodifyForms({
  components: {
    string: TextField,
    number: NumberField,
    boolean: CheckboxField,
    enum: SelectField,
    date: DateField,
    // extra components, selected with .meta({ component: 'textarea' })
    textarea: TextareaField,
    radio: RadioGroupField,
  },
  layout: { object: Fieldset, array: ArrayField, submit: SubmitButton },
})

declare module 'zodify-forms' {
  interface Register {
    forms: typeof forms
  }
}
```

The five kind keys are required; `layout` falls back to the HTML set. The
`Register` augmentation is optional: it only makes `component` names
autocomplete in `.meta()`. Without it everything works and an unknown name is
a runtime error that lists the registered names.

A field component receives one typed props object:

```ts
type FieldProps<Value> = {
  field: { name: string; value: Value; onChange; onBlur; ref }
  id: string
  label: string
  description?: string
  placeholder?: string
  required: boolean
  error?: string
  options?: Array<{ label: string; value: string | number }> // enums
  meta: FieldMeta
}
```

### 2. Describe fields in the schema

```ts
const schema = z.object({
  email: z.email().meta({ label: 'E-mail', placeholder: 'you@example.com' }),
  role: z.enum(['admin', 'user']).default('user').meta({ component: 'radio' }),
  birthday: z.iso.date().optional(),
  bio: z.string().optional().meta({ component: 'textarea' }),
})
```

`zod-to-fields` augments Zod's `GlobalMeta` with `label`, `placeholder`,
`component` and `hidden`. `description` is already part of Zod's metadata, and
Zod's own `title` is accepted as a fallback for `label`. Field order is the
key order of the schema; there is no `order` option. Defaults without metadata: the label is the humanized key,
`z.email()` renders `type="email"`, and so on.

### 3a. Render the whole form

```tsx
;<forms.Form
  schema={schema}
  defaultValues={user}
  onSubmit={values => save(values)}
/>
```

`values` is `z.output<typeof schema>`; `defaultValues` is a deep partial of
`z.input<typeof schema>`.

### 3b. Or place fields yourself

```tsx
const form = forms.useForm({ schema, defaultValues: user })

return (
  <form.Root onSubmit={values => save(values)}>
    <div className="grid grid-cols-2 gap-4">
      <form.Field name="email" />
      <form.Field name="role" label="Access level" />
    </div>
    <form.Fields except={['email', 'role']} />
    <form.Submit>Save</form.Submit>
  </form.Root>
)
```

- `name` accepts only paths that exist in the schema (`'address.city'`).
- Props on a slot override metadata for that one usage.
- `form.Fields` renders the remaining fields; `only` and `except` are typed too.
- `form.rhf` exposes the underlying React Hook Form instance as an escape hatch.

### Arrays

```tsx
<form.Array name="tags">
  {row => (
    <div className="flex gap-2">
      <row.Field name="name" />
      <row.Remove>Remove</row.Remove>
    </div>
  )}
</form.Array>
<form.Append name="tags">Add tag</form.Append>
```

Built on `useFieldArray`. `row.Field` names are typed against the element
schema. v1 supports arrays of objects, and arrays of enums as a multi-select.
Arrays of plain strings or numbers come later.

### Conditional fields

```ts
const schema = z.object({
  contact: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('email'), address: z.email() }),
    z.object({ kind: z.literal('phone'), number: z.e164() }),
  ]),
})
```

The discriminator renders as an enum field; only the active variant's fields
are mounted. Visibility and validation cannot disagree, because both come from
the schema. Fields of inactive variants are unregistered so stale values are
not submitted.

### Dates

`z.date()` gives the component a `Date`; `z.iso.date()` and `z.iso.datetime()`
give it a string. The HTML set converts to and from the input's string value.
Custom components get the form value as is.

## Designed to be used by AI agents

The library should work on the first try when a coding agent picks it up, and
be easy for an agent to find and choose. That shapes the API and the docs:

- **Standard Zod, no private DSL.** Config is `.meta()`, conditionals are
  `z.discriminatedUnion`. An agent that knows Zod already knows most of the
  API.
- **One way to do each thing.** A small surface (`createZodifyForms`, `Form`,
  `useForm`, `Field`, `Fields`, `Array`, `Submit`; `describeSchema` in the
  core). No deprecated or alternative spellings in the docs.
- **Nothing required outside the code.** No codegen, no config file, no
  mandatory module augmentation.
- **Errors that say what to do.** Every thrown error names the field path, the
  cause and the fix (`Unsupported Zod type "bigint" at "user.id". Supported:
  ... . Use z.coerce.number() or hide the field with .meta({ hidden: true })`).
- **Docs inside the package.** JSDoc with `@example` on every export, so the
  docs are in `node_modules` where agents and editors read them. The tarball
  also ships `llms.txt` (a short index) and `llms-full.txt` (the whole docs in
  one file).
- **Recipes as complete files.** Each recipe (login form, conditional fields,
  array of rows, shadcn/ui components, Next.js) is one copy-paste file that is
  type-checked and run in CI, so examples cannot drift from the code.
- **Findable.** README states the problem in the first sentence, npm
  description and keywords name the task (`zod form generator react`), the
  docs site serves `/llms.txt`, and the repo carries an `AGENTS.md`.

Limit: whether a model suggests the library unprompted depends on how often it
appears in public code and writing, which only adoption and time change. What
the project controls is that an agent searching for "form from zod schema"
finds it and succeeds with it.

## Error handling

- Unsupported schema types and recursive schemas throw at `useForm` time with
  the field path in the message, not during render.
- A `.meta({ component })` name that is not registered is a type error, and a
  descriptive runtime error for untyped callers.
- Validation errors come from Zod through the resolver; each field component
  receives its first message as `error`.

## Testing

- `zod-to-fields`: unit tests for `describeSchema`, same style as today.
- `zodify-forms`: `bun test` with happy-dom and Testing Library for behaviour
  (render, type, submit, validation, array add and remove, variant switching).
- Type tests: files with `@ts-expect-error` checked by `tsc` for slot names,
  value types and component names.
- `apps/playground` (Vite, React 19) as a manual test bed and the source of
  documentation examples, including one with shadcn/ui components.

## Milestones

1. `zod-to-fields` 0.2: `describeSchema`, metadata, `required`, string and date
   formats, array and union nodes. Released together with the Zod 4 migration,
   because 0.2.0 was not published yet.
2. `zodify-forms` 0.1: `createZodifyForms`, `Form`, `useForm`, `Root`, `Field`,
   `Fields`, `Submit`, HTML set, primitives, enums and nested objects.
3. Arrays.
4. Dates and discriminated unions.
5. Playground, docs, recipes, `llms.txt` and the shadcn/ui example. JSDoc and
   error messages are part of every milestone, not this one.

Each milestone is a separate pull request with its own changeset. The first
publish of `zodify-forms` has to be done by hand once, because npm trusted
publishing can only be configured for a package that already exists.

## Open questions

- Should `form.Fields` track which fields were already placed, so `except` is
  not needed? Nicer to use, but it needs registration through context and makes
  render order matter. Proposed: not in v1.
- Layout hints in metadata (columns, groups)? Proposed: no. Layout belongs to
  the slots, not to the schema.
