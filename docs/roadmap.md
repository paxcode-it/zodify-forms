# Roadmap

What is planned, roughly in order. Move items, do not let this page lie.

## Now

Both packages are on npm. Releases go through the Version Packages pull
request (see [Releasing](./releasing.md)).

1. **Use them in a real project** and fix what gets in the way, before
   adding features.

## Next

- **More schema types.** Nested discriminated unions, records (a key and
  value editor), tuples.
- **Several files in one control.** `z.array(z.file())` renders one file
  input per item; a `multiple` input (or a drop zone) for the whole array
  needs a component kind of its own. `parseFormData` already reads it.
- **Known gaps.** Typed names of fields skip the check for
  `.meta({ hidden: true })` (see [Decisions](./decisions.md)); `Add` has
  no name of its own beyond the legend of its list; `z.iso.datetime()` is
  read and shown in the time zone of the machine that does it, which for
  server-rendered HTML is the server; a `.default()` on one side of an
  intersection is not used; a default that follows the clock looks fixed
  to `parseFormData` in a fresh process.
- **Async checks per field.** After the first submit every change
  validates the whole schema, async checks included. Validating only the
  field that changed needs support in the core.

## Later, if asked for

- Adapters for Vue or Svelte as packages (today: examples).
- Uses beyond forms: table columns, filter bars, CLI prompts from the same
  field nodes.
- Typed form state (`FormValues<typeof schema>`) instead of `unknown`.

## Not planned

- Predicate-based conditional fields in metadata. Use
  `z.discriminatedUnion()`.
- Zod 3 schemas.
- Layout hints (columns, groups) in metadata. Layout belongs to the UI.
