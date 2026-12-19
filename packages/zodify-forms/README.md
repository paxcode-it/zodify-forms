<h1 align="center">
   zodify-forms
</h1>

<p align="center">
    <img src="https://raw.githubusercontent.com/paxcode-it/zodify-forms/main/packages/zodify-forms/zodify-forms.svg" alt="Logo" height="300" />
</p>

<p align="center">
    <img src="https://raw.githubusercontent.com/paxcode-it/zodify-forms/main/docs/media/zodify-forms-demo.gif" alt="A Zod schema, the shadcn/ui form generated from it, and counters showing that typing renders only the field that is typed in" />
</p>

`zodify-forms` generates React forms from [Zod 4](https://zod.dev) schemas.
Give it a schema and you get a working form: the right control for every
field, validation and messages from the same schema, and typed values on
submit. Render it with the built-in plain HTML controls or with your own
components, and lay it out by hand where you need to.

- **One schema.** Fields, labels, validation, conditional fields and the type
  of the submitted values all come from it.
- **Your components.** Bind them once per app; every form uses them.
- **Typed slots.** Place single fields in your own layout. Field names are
  checked against the schema.
- **Built on [React Hook Form](https://react-hook-form.com).**

## Install

```bash
npm install zodify-forms react-hook-form zod
```

Requires React 19, React Hook Form 7.88 or newer and Zod 4.

## Quick start

```tsx
import { z } from 'zod'
import { Form } from 'zodify-forms'

const schema = z.object({
  email: z.email().meta({ label: 'E-mail', placeholder: 'you@example.com' }),
  age: z.number().min(18).optional(),
  role: z.enum(['admin', 'user']).default('user'),
  newsletter: z.boolean().default(false),
})

export function SignUp() {
  return <Form schema={schema} onSubmit={values => save(values)} />
}
```

This renders an e-mail input, a number input, a select and a checkbox, each
with a label. On submit the form is validated with the schema; invalid fields
show their message, and `onSubmit` is called only with valid data.
`values` is typed as the output of the schema:
`{ email: string; age?: number; role: 'admin' | 'user'; newsletter: boolean }`.

`Form` props:

| Prop            | Type                        | Meaning                                             |
| --------------- | --------------------------- | --------------------------------------------------- |
| `schema`        | Zod schema                  | A `z.object()` or `z.discriminatedUnion()`.         |
| `onSubmit`      | `(values) => void`          | Called with the output of the schema. May be async. |
| `defaultValues` | partial input of the schema | Values to start from, for example a record to edit. |
| `children`      | `ReactNode`                 | Text of the submit button. Default: `Submit`.       |
| others          | `<form>` attributes         | `className`, `id`, `aria-label`, ...                |

Define the schema outside the component, so it is the same object on every
render.

## What a schema renders

| Schema                                         | Control                                   |
| ---------------------------------------------- | ----------------------------------------- |
| `z.string()`, `z.email()`, `z.url()`           | `<input>` of type `text`, `email`, `url`  |
| `z.number()`, `z.int()`                        | `<input type="number">` with `min`, `max` |
| `z.boolean()`                                  | checkbox                                  |
| `z.enum()`, `z.literal()`, unions of literals  | `<select>`                                |
| `z.date()`, `z.iso.date()`, `z.iso.datetime()` | `<input type="date">` or `datetime-local` |
| `z.object()`                                   | a group with the fields inside            |
| `z.array(z.object())`                          | rows with Add and Remove                  |
| `z.array(z.enum())`                            | a group of checkboxes                     |
| `z.array(z.string())` and other plain values   | one control per item, with Add and Remove |
| `z.discriminatedUnion()`                       | a choice, then the fields of that variant |

`.optional()`, `.nullable()`, `.default()`, `.transform()` and the other
wrappers are looked through. An empty optional field is submitted as
`undefined`.

## Configuring fields

Field settings live in the schema, in Zod's `.meta()`:

```ts
const schema = z.object({
  email: z.email().meta({
    label: 'Work e-mail',
    description: 'We only use it to sign you in.',
    placeholder: 'you@company.com',
  }),
  bio: z.string().optional().meta({ component: 'textarea' }),
  internalId: z.string().meta({ hidden: true }),
})
```

| Key           | Effect                                                                |
| ------------- | --------------------------------------------------------------------- |
| `label`       | Label of the control. Default: the key, made readable (`First name`). |
| `description` | Help text under the control. `.describe('...')` sets the same.        |
| `placeholder` | Placeholder of the control.                                           |
| `component`   | Name of a registered component to render the field with.              |
| `hidden`      | `true` leaves the field out of the form and keeps its value.          |

A hidden field has no control, but its value travels with the form: pass the
record in `defaultValues`, and `onSubmit` gets `internalId` back unchanged.

## Laying a form out yourself

`useForm` returns the parts of a form as components. Place the fields you
care about by name and let `Fields` render the rest.

```tsx
import { useForm } from 'zodify-forms'

export function Profile() {
  const form = useForm({ schema, defaultValues: { role: 'admin' } })

  return (
    <form.Root onSubmit={values => save(values)} className='profile'>
      <div className='grid'>
        <form.Field name='email' />
        <form.Field name='role' label='Access level' />
      </div>
      <form.Fields except={['email', 'role']} />
      <form.FormError />
      <form.Submit>Save</form.Submit>
    </form.Root>
  )
}
```

| Part             | What it renders                                                         |
| ---------------- | ----------------------------------------------------------------------- |
| `form.Root`      | The `<form>`. Takes `onSubmit` and any `<form>` attribute.              |
| `form.Field`     | One field by `name`. For an object, array or union: the whole group.    |
| `form.Fields`    | Every top-level field, or those picked with `only` / `except`.          |
| `form.FormError` | The message for the form as a whole (see below).                        |
| `form.Submit`    | The submit button, disabled while `onSubmit` runs.                      |
| `form.reset()`   | Back to the starting values; `form.reset(values)` starts from new ones. |
| `form.rhf`       | The React Hook Form instance (`watch`, `setValue`, `formState`, ...).   |

`name` is a dot path and is checked by TypeScript: `"email"`,
`"address.city"`, `"tags.0.name"`. A misspelled name is a compile error.

`form.Field` accepts `label`, `description`, `placeholder` and `component` to
override the schema's metadata for that one place.

Where messages appear:

- A field shows its own message.
- A group, an array and a row show the message of a `.refine()` on them,
  next to the messages of the fields inside.
- `form.FormError` shows the message of a `.refine()` on the whole schema.
  It also names a field that is invalid but not on screen, such as
  `Email: Required` for a field you did not place, so always render it: a
  form never refuses to submit without saying why.

`defaultValues` are read once, when the form is first rendered. When the
record arrives later, call `form.reset(record)`. To show a different form in
the same place, give the component another `key`.

## Conditional fields

Model fields that depend on a choice as a discriminated union. The form shows
the choice and only the fields of the selected variant, and validation follows
the same rule.

```ts
const schema = z.object({
  contact: z.discriminatedUnion('by', [
    z.object({ by: z.literal('email'), address: z.email() }),
    z.object({ by: z.literal('phone'), number: z.string() }),
  ]),
})
```

A union on `true` / `false` renders as a checkbox that reveals more fields:

```ts
z.discriminatedUnion('isCompany', [
  z.object({ isCompany: z.literal(false) }),
  z.object({ isCompany: z.literal(true), taxId: z.string() }),
])
```

With slots, `<form.Field name="contact.number" />` renders only while its
variant is selected, and `<form.Field name="contact.by" />` is the choice
itself.

## Arrays

```ts
const schema = z.object({
  guests: z.array(z.object({ name: z.string() })).max(4),
  sizes: z.array(z.enum(['s', 'm', 'l'])),
})
```

`guests` renders rows with Add and Remove buttons; `sizes` renders a group of
checkboxes. Limits such as `.max(4)` are validated on submit.

## Your own components

Bind your components once and use the returned `Form` and `useForm`
everywhere. Kinds you leave out keep the plain HTML control.

```tsx
// forms.ts
import {
  createZodifyForms,
  type EnumFieldProps,
  inputAttributes,
  type StringFieldProps,
} from 'zodify-forms'

function TextField({
  field,
  id,
  label,
  description,
  error,
  node,
}: StringFieldProps) {
  return (
    <div className='field'>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className='input'
        {...inputAttributes(node)}
        {...field}
        aria-invalid={error ? true : undefined}
      />
      {description ? <p className='hint'>{description}</p> : null}
      {error ? (
        <p className='error' role='alert'>
          {error}
        </p>
      ) : null}
    </div>
  )
}

function RadioGroup({ field, label, node }: EnumFieldProps) {
  return (
    <fieldset>
      <legend>{label}</legend>
      {node.options.map(option => (
        <label key={String(option.value)}>
          <input
            type='radio'
            name={field.name}
            checked={field.value === option.value}
            onChange={() => field.onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}

export const forms = createZodifyForms({
  components: {
    string: TextField, // replaces the control for every string field
    radio: RadioGroup, // an extra component, selected by name
  },
})
```

```tsx
import { forms } from './forms'

const schema = z.object({
  name: z.string().describe('As on your ID'),
  plan: z.enum(['free', 'team']).meta({ component: 'radio' }),
})

<forms.Form schema={schema} onSubmit={save} />
```

### Field components

A field component receives these props:

| Prop          | Meaning                                                                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `field`       | `{ name, value, onChange, onBlur, ref }`. Spread it on a native control, or connect it yourself. `onChange` accepts a value or a change event. |
| `id`          | Unique id for the control; use it as `htmlFor` of the label.                                                                                   |
| `label`       | From the slot, the metadata or the key.                                                                                                        |
| `description` | Help text, if any.                                                                                                                             |
| `placeholder` | Placeholder, if any.                                                                                                                           |
| `required`    | `false` for optional, nullable and defaulted fields.                                                                                           |
| `error`       | Validation message, when the field is invalid.                                                                                                 |
| `node`        | The field node from [`zod-to-fields`](../zod-to-fields): `options`, `format`, `min`, `max`, `meta`, ...                                        |

There is one prop type per kind of field:

| Key in `components` | Props type              | `field.value`                          |
| ------------------- | ----------------------- | -------------------------------------- |
| `string`            | `StringFieldProps`      | the text of the input                  |
| `number`            | `NumberFieldProps`      | the text of the input (`'30'`)         |
| `date`              | `DateFieldProps`        | the text of the input (`'2026-01-31'`) |
| `boolean`           | `BooleanFieldProps`     | `true` or `false`                      |
| `enum`              | `EnumFieldProps`        | the value of the selected option       |
| `multiselect`       | `MultiselectFieldProps` | the values of the selected options     |

Number and date fields hold text while the user types and are converted when
the form is submitted, so a number input can show `1.` halfway through
`1.5`. A control that does not work with text (a slider, a date picker) can
pass the value itself to `field.onChange`: a number, or a `Date`.

Spread `field` on the input of a string, number or date component and leave
`field.value` alone, unless the component has to show the value itself. See
[Renders](#renders).

`inputAttributes(node)` returns the attributes of an `<input>` for a string,
number or date field: `type`, `min`, `max`, `step`, `minLength`, `maxLength`.

Extra keys in `components` (like `radio` above) are selected with
`.meta({ component: 'radio' })` in the schema or `component="radio"` on a
slot. An unknown name throws an error that lists the registered names.

### Layout components

The parts around fields can be replaced too:

```tsx
createZodifyForms({
  layout: {
    object: Section, // ObjectLayoutProps: label, description, error, children
    array: RowList, // ArrayLayoutProps: label, rows, append, error
    submit: SaveButton, // SubmitLayoutProps: children, submitting
    formError: Banner, // FormErrorLayoutProps: message
  },
})
```

Each row of `ArrayLayoutProps['rows']` has `key`, `index`, `children` (the
controls of the row), `error` (the message of the row as a whole) and
`remove()`.

A field cannot be named `root`: React Hook Form keeps the message of a group
under that name.

The built-in sets are exported as `htmlComponents` and `htmlLayout`, to wrap
or extend.

### Autocomplete for component names

Register your forms object once to have TypeScript check
`.meta({ component: '...' })` in every schema. This is optional.

```ts
declare module 'zodify-forms' {
  interface Register {
    forms: typeof forms
  }
}
```

### shadcn/ui

[`demo/src/forms.tsx`](https://github.com/paxcode-it/zodify-forms/blob/main/demo/src/forms.tsx)
binds shadcn/ui components (Field, Input, Select, Checkbox, Switch,
RadioGroup, Button) to `zodify-forms`. Copy the file into an app that uses
shadcn/ui; the [demo](https://github.com/paxcode-it/zodify-forms/tree/main/demo)
is the form in the animation above.

## Renders

Typing renders nothing. The inputs of string, number and date fields are
not controlled: React Hook Form reads and writes the elements, as with its
`register`. Focus and blur render nothing either. A field renders when its
message appears or goes away.

That works when a component spreads `field` on its input, as in
`<input {...field} />`: `value` is deliberately not part of the spread. A
component that reads `field.value` (a slider, a masked input, a character
counter) gets the current value and renders on every change, like any
controlled component. Checkboxes, selects and other choices are controlled,
and render when their value changes.

The slots of `useForm` are memoized, so when the component that owns the
form renders again, fields whose props did not change are left alone. Pass
`only` and `except` inline if you like: they are compared by what they list.

Submitting renders every field, because React Hook Form tells all of them
that the form was submitted.

## Messages

Messages come from Zod. Set your own on the schema:

```ts
z.object({
  name: z.string({ error: 'Tell us your name' }),
  age: z.number().min(18, 'You have to be an adult'),
})
```

A required field that was left empty shows `Required`. Change that text for
all forms with `createZodifyForms({ requiredMessage: 'This field is required' })`.
Zod's [locales](https://zod.dev/error-customization) apply to every other
message.

## Reading the same form on a server

Every control is named with the dot path of its field, so a form can also be
posted natively and read with `parseFormData` from `zod-to-fields`:

```ts
import { parseFormData } from 'zod-to-fields'

export async function signUp(formData: FormData) {
  const result = parseFormData(schema, formData)

  if (!result.success) return { errors: result.errors }

  await save(result.data)
}
```

## Examples

- [A sign-up form](https://github.com/paxcode-it/zodify-forms/blob/main/examples/src/zodify-forms/SignUpForm.tsx)
  with slots, conditional fields and array rows.
- [Reviewing an AI tool call](https://github.com/paxcode-it/zodify-forms/blob/main/examples/src/tool-approval/ToolApproval.tsx):
  a form generated from a tool's input schema, where a person corrects and
  approves the arguments a model proposed.

## Exports

- Components and hooks: `Form`, `useForm`, `createZodifyForms`.
- Helpers: `inputAttributes`, `htmlComponents`, `htmlLayout`.
- Types: `FieldProps`, `StringFieldProps`, `NumberFieldProps`,
  `DateFieldProps`, `BooleanFieldProps`, `EnumFieldProps`,
  `MultiselectFieldProps`, `FieldComponents`, `LayoutComponents`,
  `ObjectLayoutProps`, `ArrayLayoutProps`, `ArrayRow`, `SubmitLayoutProps`,
  `FormErrorLayoutProps`, `FormProps`, `FormApi`, `UseFormOptions`,
  `ZodifyFormsOptions`, `ZodifyForms`, `FieldName`, `DefaultValues`,
  `Register`, `ComponentName`, `OptionValue`.

## Contributing

See [CONTRIBUTING.md](https://github.com/paxcode-it/zodify-forms/blob/main/CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
