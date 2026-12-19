---
"zod-to-fields": minor
---

More of Zod, and fixes for what the first review left open.

**New**

- `z.file()` is a `file` node with `accept`, `minSize` and `maxSize`. The
  form state holds the `File`; `parseFormData` reads it from a file input,
  and several files for `z.array(z.file())`.
- Intersections: `a.and(b)` of two objects is one `object` node, and of an
  object and a discriminated union it is that `union` with the shared fields
  in every variant.
- `.meta({ optionLabels: { admin: 'Administrator' } })` labels the options of
  an enum, and the variants of a union when set on a discriminator literal.
- `parseFormValuesAsync` and `parseFormDataAsync` for schemas with async
  checks. The sync functions now say which function to use instead of
  passing Zod's error on.

**Fixed**

- A default given as a function, such as `.default(() => new Date())`, was
  called once per schema. It is now called for every form.
- `parseFormData` reported messages under renumbered rows. After posting
  `tags.0` and `tags.2`, a message for the second row is under `tags.2`.
- A number field accepted everything `Number()` reads, including `0x10` and
  `Infinity`. Only decimal numbers are read now.

**Changes you may notice**

- `FieldNode` has a new kind, `file`. A `switch` over `node.kind` that
  TypeScript checks for completeness needs a case for it.
- `defaultValue` of a node is a getter.
