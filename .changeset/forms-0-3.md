---
"zodify-forms": minor
---

Server rendering, messages from the server, rows you lay out, files and
translation.

**New**

- HTML rendered on a server has the values of text, number and date inputs:
  `{...field}` now carries `defaultValue`. Before, those inputs were empty
  until the page hydrated.
- `onSubmit` can return `{ errors }` to show messages that only the server
  knows, by dot path, with `''` for the form. A server action that returns
  the `errors` of `parseFormData` can be passed as it is. `onSubmit` may
  now return anything; before, TypeScript accepted only `void`.
- `form.Array` lays out the rows of an array of objects by hand, with a
  typed `row.Field`, `row.index` and `row.remove`. It nests for arrays
  inside rows.
- `z.file()` renders a file input; bind your own with the `file` component
  and `FileFieldProps`.
- `createZodifyForms({ useTranslate })` translates labels, descriptions,
  placeholders, option labels and messages that come from the schema.
- Schemas with async checks are validated on submit.
- Option labels from `.meta({ optionLabels })`, and intersections of an
  object with a discriminated union for fields that every variant shares.

**Fixed**

- Changing the variant of a union kept nothing. Fields that both variants
  describe the same way now keep what was typed.
- An invalid item in a list of plain values (`z.array(z.string())`) takes
  focus on submit.
- A row of an array of objects is a named group (`Guests 2`), so a screen
  reader says which row a Remove button belongs to.
- Keys written as numbers (`z.object({ 1: z.string() })`) are accepted as
  field names by TypeScript.

**Changes you may notice**

- A string, number or date component that spreads `field` and also passes
  `value` has to read `field.value` before the spread
  (`const { value } = field`), or React warns about an input with both
  `value` and `defaultValue`.
- `FieldComponents` has a new key, `file`. It is optional in
  `createZodifyForms`, like every other key.
