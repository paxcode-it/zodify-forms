# zodify-forms

## 0.3.0

### Minor Changes

- [#17](https://github.com/paxcode-it/zodify-forms/pull/17) [`fe1af23`](https://github.com/paxcode-it/zodify-forms/commit/fe1af23d5b2ba41a96e7ad5849cd73a0f9974b0c) Thanks [@wojtekKrol](https://github.com/wojtekKrol)! - Server rendering, messages from the server, rows you lay out, files and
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

### Patch Changes

- Updated dependencies [[`b3d71a1`](https://github.com/paxcode-it/zodify-forms/commit/b3d71a19e3277d9e296457a740450fcd8c399d19)]:
  - zod-to-fields@0.3.0

## 0.2.0

### Minor Changes

- [#15](https://github.com/paxcode-it/zodify-forms/pull/15) [`af110bc`](https://github.com/paxcode-it/zodify-forms/commit/af110bc55355a9639a7491f62f7b53481bf431da) Thanks [@wojtekKrol](https://github.com/wojtekKrol)! - Typing no longer renders anything. String, number and date fields are not controlled any more: React Hook Form reads and writes their inputs, and a field renders only when its message changes. `<input {...field} />` keeps working, because `value` is left out of the spread. A component that reads `field.value` gets the current value and renders on every change, as before.

  The slots returned by `useForm` are memoized. When the component that owns the form renders again, fields whose props did not change are left alone, which also removes a second render of every field when the form mounts.

## 0.1.1

### Patch Changes

- [#13](https://github.com/paxcode-it/zodify-forms/pull/13) [`96deeeb`](https://github.com/paxcode-it/zodify-forms/commit/96deeeb12c9d4c0a593e007f642fd99c511a9ac4) Thanks [@wojtekKrol](https://github.com/wojtekKrol)! - The README no longer says that the package is not on npm.
