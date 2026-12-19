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
- **Nested `row.Array`.** `form.Array` lays out the rows of one array; an
  array inside a row is rendered whole with `<row.Field>`.
- **Known gaps.** Typed names of fields skip the check for
  `.meta({ hidden: true })` (see [Decisions](./decisions.md)); `Add` has
  no name of its own beyond the legend of its list; `z.iso.datetime()` is
  read in the time zone of the machine that parses the form.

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
