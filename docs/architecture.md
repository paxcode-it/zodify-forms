# Architecture

## The idea

A Zod schema already says what a form needs: which fields exist, their types,
which are optional, what the options are, which fields depend on another one.
`zod-to-fields` reads that out of the schema once, as plain data, so any UI
can render it. Nothing is generated ahead of time and no second description
of the form has to be kept in step with the schema.

```
          describeSchema                 render (your code)
schema ───────────────────▶ FieldNode tree ─────────────────▶ controls
   │                                                             │
   │ formValues                                        user edits│
   ▼                                                             ▼
form state ◀──────────────────────────────────────────────── form state
   │
   │ parseFormValues / parseFormData (convert text, then validate with the schema)
   ▼
{ success, data } or { success: false, errors by field path }
```

## Packages

- **`zod-to-fields`** is the core and has no framework code and no
  dependencies. Everything that needs to understand a schema lives here.
- **`zodify-forms`** is the React layer: components bound once per app,
  typed field slots, React Hook Form for state. It only renders and wires; it
  does not inspect schemas itself. Design:
  [`plans/2026-12-18-zodify-forms-design.md`](./plans/2026-12-18-zodify-forms-design.md).
- **`examples`** shows the core used directly in React, Vue and Svelte, and
  doubles as an integration test.
- **`demo`** is the site: an overview with the render counters, a playground
  that evaluates a schema typed by the visitor, and the READMEs of the
  packages as docs. Its build also emits the `llms.txt` files and the
  shadcn/ui registry item.

## Field nodes

`describeSchema(schema)` returns a tree of `FieldNode`s (`src/describe/types.ts`).
A node is a discriminated union on `kind`:

- leaves: `string`, `number`, `boolean`, `date`, `file`, `enum`
- containers: `object` (`fields`), `array` (`element`), `union`
  (`discriminator` and `variants`)

An intersection has no node of its own: two objects are described as one
`object`, and an object with a discriminated union as that `union` with the
fields of the object in every variant (`describeIntersection`). The shared
fields are the same node objects in every variant.

Every node carries `key`, `path`, `label`, `required`, `nullable`,
`defaultValue` and `meta`. `defaultValue` is a getter that reads Zod's
definition on every access, so a default given as a function is called for
every form and not once per schema. Paths are dot paths; an array element uses `*`
(`tags.*.name`), which a renderer replaces with the row index.

How a schema becomes a node:

1. `unwrapChain` (`src/describe/unwrap.ts`) lists the schema and everything it
   wraps, outermost first: `optional`, `nullable`, `default`, `prefault`,
   `catch`, `readonly`, `nonoptional`, `pipe`, `lazy`. The last item is the
   base schema.
2. `describeBase` reads what the wrappers say: `required`, `nullable`, the
   default value, and the merged metadata of every wrapper (outer wins).
3. `describeChain` switches on the base schema's `def.type` and adds what the
   kind needs. Checks (`.min()`, `.max()`, formats) are read from
   `def.checks`, because that works for both `zod` and `zod/mini`.
4. Objects, arrays and unions recurse. The containers passed on the way down
   are tracked so a schema that contains itself is rejected with its path.

Fields with `.meta({ hidden: true })` are skipped before their type is looked
at, which is also the escape hatch for unsupported types. Their keys are kept
in `hiddenKeys` of the parent node, and the form functions copy the values of
those keys through untouched, so an `id` survives an edit form.

## Form state

`formValues` and `parseFormValues` are two directions of one conversion
(`src/form`):

| Kind                       | In the form state                    | Parsed back to                                                     |
| -------------------------- | ------------------------------------ | ------------------------------------------------------------------ |
| `string`, `number`, `date` | text of the input (`''` when empty)  | string, number, `Date` or ISO text; empty is `undefined` or `null` |
| `boolean`                  | `true` / `false`                     | the same                                                           |
| `file`                     | the `File`, or `undefined`           | the same; a file with no name and no size is no file               |
| `enum`                     | option value, or its text            | the option value                                                   |
| `object`                   | object                               | object; an untouched optional object is `undefined`                |
| `array`                    | array                                | array                                                              |
| `union`                    | discriminator and its variant fields | only the selected variant's fields; `undefined` with no variant    |

"Untouched" for an optional object means empty, or equal to what `formValues`
builds for it from nothing (defaults and first options). Only `undefined`
gets a default when the state is built; `null` is a value.

Inputs hold text so that typing is never fought by a conversion (`'1.'` stays
`'1.'`). The conversion runs once, on submit, and then the schema validates.

`parseFormData` first reads a `FormData` (or `URLSearchParams`) into the same
state shape by walking the node tree and looking up each field's path, then
shares the rest with `parseFormValues`. Walking the tree, instead of parsing
the names, is why unknown names are ignored and why an absent checkbox can be
read as `false`. Rows are read in the order of their posted indexes, which
may have gaps; `readState` records the posted indexes of every array, and
the paths of the messages are translated back to them (`postedPath`), so a
message for `tags.2.name` is reported under the name that was posted.

Each parse function has an async twin that calls `safeParseAsync`. The
sync ones turn Zod's "encountered a promise" error into one that names the
function to call.

`describeSchema` results are cached per schema instance in a `WeakMap`
(`rootOf` in `formValues.ts`), so calling these functions on every submit
does not describe the schema again.

## The React layer

`zodify-forms` (`packages/zodify-forms/src`) is a renderer for field nodes
plus React Hook Form wiring.

- **State.** React Hook Form holds the form state from `formValues`, so
  inputs hold text. The resolver (`resolver.ts`) calls
  `parseFormValuesAsync` and places messages where React Hook Form expects
  them (`placeMessages`, which messages returned by `onSubmit` go through
  as well): by field path, under
  `root` for the form, under `<path>.root` for a group, an array or a row as
  a whole (so the messages of the fields inside are kept). Every view
  registers the path it shows messages for (`useShown`); a message for any
  other path is moved to `root` with the label of its field, so a hidden or
  unplaced field cannot block a form silently. React Hook Form validates a
  group again only for arrays, so `useRevalidation` does it for groups and
  rows while they show a message. It compares the values by content and
  skips its first look, because validating at once would drop a message
  that came from the server.
  `onSubmit` receives the resolver's values, which are the output of the
  schema.
- **Rendering.** `NodeView` (`render.tsx`) picks a view per node kind:
  `TextView` for string, number and date fields (React Hook Form's
  `register`: the input is not controlled, `field.value` is a getter
  that starts a value subscription only when a component reads it, and
  `field.defaultValue` puts the starting text into HTML rendered on a
  server),
  `ChoiceView` for booleans, enums and files (`useController`; for a file
  it also keeps the input in step with the value through the element it
  gets from `field.ref`), `RowArrayView` (`useFieldArray`, for arrays
  of objects and unions), `ValueArrayView` (an array of plain values is one
  form value), `MultiselectView` (array of enums) and `UnionContents`
  (`useWatch` on the discriminator, then the fields of that variant).
  Choosing a variant writes `formValues(union, { [key]: value })` over the
  union's value, with the values of the fields that both variants describe
  the same way (`sharedValues`).
- **Texts.** `useTexts` gives a view its label, description, placeholder,
  option labels and a function for messages. Texts from the schema pass
  through the function returned by the `useTranslate` hook of
  `createZodifyForms`; texts set on a slot do not.
- **Components.** A view looks its component up by name: the slot's
  `component`, then `meta.component`, then the node kind. The map is the
  built-in HTML set overlaid with what was passed to `createZodifyForms`.
- **Slots.** `useForm` builds the slot components (`Root`, `Field`, ...)
  once per form in a state initializer, closing over an `instance` object
  that always reads the current schema and node tree. `Field` resolves its
  dot path with `locate` (`paths.ts`); a path through a union is watched so
  the field disappears when its variant is not selected. `Array` renders
  `RowArrayView` with a function for the rows; `row.Field` is one memoized
  component per row path (`rowField` in `create.tsx`), bound to that row
  wherever it is rendered. The slots are
  memoized (`Fields` compares `only` and `except` by content), so a render
  of the component that owns the form does not reach the fields; a field
  renders through its own React Hook Form subscription.
- **Typed names.** `FieldName<Schema>` is the union of every dot path of
  the schema's input type (`types.ts`).

## Build and checks

- **tsdown** builds one ESM file and one `.d.ts` per package, and runs
  publint and attw on the result.
- **bun test** runs package tests; type-level expectations are
  `@ts-expect-error` lines checked by `tsc`. `zodify-forms` tests render
  into happy-dom with Testing Library.
- **Vitest with happy-dom** runs the examples, because Vue and Svelte
  components need the Vite plugins to compile.
- **Turborepo** runs everything; each task builds dependencies first.
- **CI** (`.github/workflows/ci.yml`) runs Biome, typecheck, tests and build
  on every pull request and on `main`.
