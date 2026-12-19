# Roadmap

What is planned, roughly in order. Move items, do not let this page lie.

## Now

Both packages are on npm since 2026-12-19: `zod-to-fields` 0.2.0 and
`zodify-forms` 0.1.0. Releases go through the Version Packages pull request
(see [Releasing](./releasing.md)).

1. **Use them in a real project** and fix what gets in the way, before
   adding features.

## Next

- **Row slots for arrays.** `form.Array` with a typed `row.Field`, to lay out
  the rows of one array by hand. Today rows are customized for all arrays at
  once through `layout.array`.
- **A shadcn/ui registry item.** The bindings exist as a file to copy
  (`demo/src/forms.tsx`). A registry item would make it
  `shadcn add <url>`.

- **More schema types.** Intersections (shared fields plus a discriminated
  union), nested discriminated unions, `z.file()`, records.
- **Option labels and translation.** Labels for enum options from metadata,
  and a hook to translate labels.
- **Async validation.** `parseFormValuesAsync` / `parseFormDataAsync` for
  schemas with async refinements.
- **Docs site** with a live playground and `llms.txt` at its root.

- **Known gaps from the first review.** Typed paths accept hidden fields
  and reject numeric keys; items of a value array and of a checkbox group
  have no focus on error (the first checkbox does); `Add` and `Remove` have
  no name that says which list they belong to; defaults from a function are
  read once per schema; `parseFormData` renumbers sparse row indexes; a
  number field accepts everything `Number()` does (`'0x10'`).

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
