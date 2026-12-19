# Roadmap

What is planned, roughly in order. Move items, do not let this page lie.

## Now

1. **Release `zod-to-fields` 0.2.0.** Rewritten for Zod 4: `describeSchema`,
   `formValues`, `parseFormValues`, `parseFormData`. Needs the npm trusted
   publisher (see [Releasing](./releasing.md)).
2. **Publish `zodify-forms` 0.1** for React. It is built and tested: `Form`,
   `useForm` with typed slots, `createZodifyForms`, every field kind
   including arrays and discriminated unions. The first publish is manual,
   see [Releasing](./releasing.md).

## Next

- **Row slots for arrays.** `form.Array` with a typed `row.Field`, to lay out
  the rows of one array by hand. Today rows are customized for all arrays at
  once through `layout.array`.
- **A shadcn/ui component set** as a copy-paste recipe for `zodify-forms`.

- **A form for an AI tool call.** Agent SDKs describe tool inputs with Zod
  schemas. An example that renders a tool's input schema as a form, so a
  person can review and correct the arguments before the tool runs.
- **More schema types.** Intersections (shared fields plus a discriminated
  union), nested discriminated unions, `z.file()`, records.
- **Option labels and translation.** Labels for enum options from metadata,
  and a hook to translate labels.
- **Async validation.** `parseFormValuesAsync` / `parseFormDataAsync` for
  schemas with async refinements.
- **Docs site** with a live playground and `llms.txt` at its root.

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
