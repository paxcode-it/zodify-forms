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

| Prop            | Type                        | Meaning                                                                                                                   |
| --------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `schema`        | Zod schema                  | A `z.object()` or `z.discriminatedUnion()`.                                                                               |
| `onSubmit`      | `(values) => void`          | Called with the output of the schema. May be async, and may return [messages from the server](#messages-from-the-server). |
| `defaultValues` | partial input of the schema | Values to start from, for example a record to edit.                                                                       |
| `children`      | `ReactNode`                 | Text of the submit button. Default: `Submit`.                                                                             |
| others          | `<form>` attributes         | `className`, `id`, `aria-label`, ...                                                                                      |

Define the schema outside the component, so it is the same object on every
render.

## What a schema renders

| Schema                                             | Control                                   |
| -------------------------------------------------- | ----------------------------------------- |
| `z.string()`, `z.email()`, `z.url()`               | `<input>` of type `text`, `email`, `url`  |
| `z.number()`, `z.int()`                            | `<input type="number">` with `min`, `max` |
| `z.boolean()`                                      | checkbox                                  |
| `z.enum()`, `z.literal()`, unions of literals      | `<select>`                                |
| `z.date()`, `z.iso.date()`, `z.iso.datetime()`     | `<input type="date">` or `datetime-local` |
| `z.file()`                                         | `<input type="file">` with `accept`       |
| `z.object()`                                       | a group with the fields inside            |
| `z.array(z.object())`                              | rows with Add and Remove                  |
| `z.array(z.enum())`                                | a group of checkboxes                     |
| `z.array(z.string())` and other plain values       | one control per item, with Add and Remove |
| `z.discriminatedUnion()`                           | a choice, then the fields of that variant |
| `a.and(b)` of objects, or of an object and a union | the fields of both sides                  |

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

| Key            | Effect                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| `label`        | Label of the control. Default: the key, made readable (`First name`).                                         |
| `description`  | Help text under the control. `.describe('...')` sets the same.                                                |
| `placeholder`  | Placeholder of the control.                                                                                   |
| `component`    | Name of a registered component to render the field with.                                                      |
| `optionLabels` | Labels for the options of an enum, by value: `{ admin: 'Administrator' }`. Default: the value, made readable. |
| `hidden`       | `true` leaves the field out of the form and keeps its value.                                                  |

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
| `form.Array`     | An array of objects whose rows you lay out (see [Arrays](#arrays)).     |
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

Fields that every variant has go in an intersection. They keep what was
typed when the choice changes; the fields of the variant that was left
start empty.

```ts
const schema = z
  .object({ email: z.email() })
  .and(
    z.discriminatedUnion('type', [
      z.object({ type: z.literal('person') }),
      z.object({ type: z.literal('company'), taxId: z.string() }),
    ])
  )
```

Label the choices with `optionLabels` on the discriminator of any variant:
`type: z.literal('company').meta({ optionLabels: { company: 'Company (VAT payer)' } })`.

## Arrays

```ts
const schema = z.object({
  guests: z.array(z.object({ name: z.string() })).max(4),
  sizes: z.array(z.enum(['s', 'm', 'l'])),
})
```

`guests` renders rows with Add and Remove buttons; `sizes` renders a group of
checkboxes. Limits such as `.max(4)` are validated on submit.

To lay out the rows of one array yourself, use `form.Array`. The function
you pass is called for every row, and `row.Field` takes the name of a field
inside the row:

```tsx
const form = useForm({ schema })

<form.Root onSubmit={save}>
  <form.Array name='guests' label='Who is coming?'>
    {row => (
      <div className='row'>
        <row.Field name='name' label={`Guest ${row.index + 1}`} />
        <button type='button' onClick={row.remove}>
          Remove
        </button>
      </div>
    )}
  </form.Array>
  <form.Submit />
</form.Root>
```

The label, the Add button and the messages still come from the `array`
layout component, which gets what you returned as the `children` of each
row. `name` has to be an array of objects, and both names are checked
against the schema. `row` has `Field`, `index` (from 0) and `remove()`.

An array inside a row is laid out the same way, by its full name. Each
`Field` stays bound to its own row:

```tsx
;<form.Array name='orders'>
  {order => (
    <>
      <order.Field name='customer' />
      <form.Array name={`orders.${order.index}.items`}>
        {item => <item.Field name='product' />}
      </form.Array>
    </>
  )}
</form.Array>
```

In a discriminated union, `form.Array` renders nothing while the selected
variant has no rows under that name.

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

| Prop          | Meaning                                                                                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `field`       | `{ name, value, onChange, onBlur, ref }`, plus `defaultValue` for string, number and date fields. Spread it on a native control, or connect it yourself. `onChange` accepts a value or a change event. |
| `id`          | Unique id for the control; use it as `htmlFor` of the label.                                                                                                                                           |
| `label`       | From the slot, the metadata or the key.                                                                                                                                                                |
| `description` | Help text, if any.                                                                                                                                                                                     |
| `placeholder` | Placeholder, if any.                                                                                                                                                                                   |
| `required`    | `false` for optional, nullable and defaulted fields.                                                                                                                                                   |
| `error`       | Validation message, when the field is invalid.                                                                                                                                                         |
| `node`        | The field node from [`zod-to-fields`](../zod-to-fields): `options`, `format`, `min`, `max`, `meta`, ...                                                                                                |

There is one prop type per kind of field:

| Key in `components` | Props type              | `field.value`                          |
| ------------------- | ----------------------- | -------------------------------------- |
| `string`            | `StringFieldProps`      | the text of the input                  |
| `number`            | `NumberFieldProps`      | the text of the input (`'30'`)         |
| `date`              | `DateFieldProps`        | the text of the input (`'2026-01-31'`) |
| `boolean`           | `BooleanFieldProps`     | `true` or `false`                      |
| `enum`              | `EnumFieldProps`        | the value of the selected option       |
| `multiselect`       | `MultiselectFieldProps` | the values of the selected options     |
| `file`              | `FileFieldProps`        | the chosen `File`, or `undefined`      |

Number and date fields hold text while the user types and are converted when
the form is submitted, so a number input can show `1.` halfway through
`1.5`. A control that does not work with text (a slider, a date picker) can
pass the value itself to `field.onChange`: a number, or a `Date`.

Spread `field` on the input of a string, number or date component and leave
`field.value` alone, unless the component has to show the value itself. See
[Renders](#renders).

A file component passes the change event of its `<input type="file">`, or a
`File` (from a drop zone, for example), to `field.onChange`. A browser does
not let a script fill a file input, so the input is not given a value;
`node.accept`, `node.minSize` and `node.maxSize` carry the limits of the
schema. Pass `field.ref` to the input: the form uses it to empty the input
when the file is dropped by a reset or a removed row.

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

One command adds the bindings and the shadcn/ui components they use (Field,
Input, Textarea, Select, RadioGroup, Checkbox, Switch, Button):

```sh
npx shadcn@latest add https://paxcode-it.github.io/zodify-forms/r/zodify-forms.json
```

It writes `components/forms.tsx`, which is yours to change:

```tsx
import { forms } from '@/components/forms'

;<forms.Form schema={schema} onSubmit={save} />
```

`forms.useForm` gives the slots. A schema picks the extra components by
name: `.meta({ component: 'textarea' })`, `'radio'` or `'switch'`. The
file is
[`demo/src/forms.tsx`](https://github.com/paxcode-it/zodify-forms/blob/main/demo/src/forms.tsx);
the [site](https://paxcode-it.github.io/zodify-forms/) has a form made with it, and a
[playground](https://paxcode-it.github.io/zodify-forms/#/playground).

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

The spread does contain `defaultValue`, the text the input starts with.
That is what puts the values into HTML rendered on a server (Next.js,
React Router), before any script runs. A component that reads `field.value`
gets no `defaultValue`, because React accepts only one of the two: read
`value` before you spread, as in
`const { value } = field` followed by `<input {...field} value={value} />`.

A `z.iso.datetime()` field is shown in local time, which on a server is the
time zone of the server until the page hydrates in the browser.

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

### Messages from the server

Some things only the server knows, such as whether an e-mail is already
registered. Return `{ errors }` from `onSubmit` to show such messages: by the
dot path of their field, with `''` for the form as a whole. That is the
shape of `errors` from `parseFormData` and `parseFormValues` in
`zod-to-fields`, so a server action can return it as it is:

```tsx
'use server'

export async function signUp(values: SignUp) {
  if (await isRegistered(values.email)) {
    return { errors: { email: 'Already registered' } }
  }

  await save(values)
}
```

```tsx
;<Form schema={schema} onSubmit={signUp} />
```

The first field with a message takes focus. A message goes away when its
field is edited; a message for a field that is not on screen is shown by
`form.FormError`. Anything else `onSubmit` returns is ignored.

### Checks that need the server

A schema may have async checks. They run with the rest of the validation:
when the form is submitted and, once it has been submitted, on every change
of any field. A check that asks a server should be cheap or remember its
answers, or it is asked on every keystroke.

```ts
z.object({
  email: z.email().refine(async email => !(await isRegistered(email)), {
    error: 'Already registered',
  }),
})
```

### Translation

Zod's [locales](https://zod.dev/error-customization) translate its own
messages. For the texts that come from your schemas, pass a hook that
returns a function: it is called for every label, description, placeholder,
option label and validation message, with the path of the field in the
schema (`'address.city'`, `'guests.*.name'`).

```tsx
import { useTranslations } from 'next-intl'

export const { Form, useForm } = createZodifyForms({
  useTranslate: () => {
    const t = useTranslations('forms')

    // Keys such as "label.address.city", "option.role.admin", "error.email".
    return (text, { type, path, value }) => {
      const key = [type, path, value]
        .filter(part => part !== undefined)
        .join('.')

      return t.has(key) ? t(key) : text
    }
  },
})
```

`type` is `'label'`, `'description'`, `'placeholder'`, `'option'` (with the
`value` of the option) or `'error'`; `text` is what would be shown without
translation, so return it for anything you have no translation for. The hook
runs in every field, which lets it read context, and the form follows a
change of language. Texts set on a slot, as in
`<form.Field name="email" label={t('workEmail')} />`, are used as written.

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
  `MultiselectFieldProps`, `FileFieldProps`, `FieldComponents`,
  `LayoutComponents`, `ObjectLayoutProps`, `ArrayLayoutProps`, `ArrayRow`,
  `SubmitLayoutProps`, `FormErrorLayoutProps`, `FormProps`, `FormApi`,
  `RowApi`, `UseFormOptions`, `ZodifyFormsOptions`, `ZodifyForms`,
  `FieldName`, `ArrayFieldName`, `DefaultValues`, `SubmitHandler`,
  `SubmitResult`, `Translate`, `TextInfo`, `Register`, `ComponentName`,
  `OptionValue`.

## Contributing

See [CONTRIBUTING.md](https://github.com/paxcode-it/zodify-forms/blob/main/CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
