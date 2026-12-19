# Decisions

Why things are the way they are. Newest first. Add an entry when a choice
would otherwise be questioned later; change an entry only to mark it as
replaced.

## 2026-12-19: a computed default does not make a group "touched"

An optional object is left out when it is still as `formValues` made it.
Defaults are read for every form now, so for `.default(() => uuid())` there
is no value to compare with: the group always looked touched, and a form
with an empty required field next to it could not be submitted. The core
remembers the last default it read from each node; a default that changes
between reads is computed, and such a field is skipped in the comparison.
A fixed default is still compared, so choosing another option does make
the group a value. What stays open: a default that follows the clock,
parsed on a server that has never built the form (`parseFormData` in a
fresh process), looks fixed there.

## 2026-12-19: `row.Field` is bound to its row, not to its place

The first version found the row of a `row.Field` through React context,
which gave one component for all rows. Inside a nested `form.Array`, the
field of the outer row then bound to the inner row and edited the wrong
value without any error. Now there is one component per row path, cached
for the life of the form. The cost: when a row is removed, the fields of
the rows after it are mounted again, because their paths change.

## 2026-12-19: `onSubmit` returns the messages of the server

Showing "already registered" needed a way in for messages that the schema
cannot produce. A `form.setErrors()` method would only exist with `useForm`
and would be one more thing to call. Returning `{ errors }` from `onSubmit`
works for `<Form>` too, and it is the shape that `parseFormData` already
returns, so a server action can be passed as `onSubmit` unchanged. Other
return values are ignored, so an action may return whatever else it likes.

## 2026-12-19: translation is a hook, texts stay in the schema

Labels could have been translation keys resolved by each component, which
needs no library support. That leaves the generated labels, the option
labels and every message to be handled in every component. `useTranslate`
is a hook that returns a function, because i18n libraries hand out their
`t` from a hook; it is called in every view, so a change of language
reaches the fields although the slots are memoized. The function gets the
schema path of the field, which lets an app keep translations by path and
leave its schemas alone.

## 2026-12-19: shared fields of a union are an intersection

Fields that every variant has were written into every variant, and lost
their values when the choice changed. An intersection of an object and a
discriminated union says "these fields, plus one of those", so it is
described as the union with the shared fields in every variant, and a change
of variant keeps the values of fields that both variants describe the same
way. Fields that only share a key (a `value` that is an e-mail in one
variant and a phone number in the other) still start empty.

## 2026-12-19: typed paths cannot know about hidden fields

`FieldName<Schema>` accepts the name of a field that is hidden with
`.meta({ hidden: true })`, and `<form.Field>` then throws "Unknown field".
Metadata is a runtime value that TypeScript does not see, so this stays a
runtime error.

## 2026-12-19: text inputs are not controlled

The first version rendered every field with `useController`, so each
keystroke rendered the field being typed in. That is what shadcn/ui's own
form recipe does, but it gives away what React Hook Form is known for. Text,
number and date fields now go through `register`: typing renders nothing.

A component that needs the value (a slider, a masked input) reads
`field.value`. That is a getter which is not enumerable, so
`<input {...field} />` stays uncontrolled, and the first read starts a
subscription that renders the field on every change. The alternative, a
separate opt-in flag per component, was one more thing to get wrong.

The cost was that HTML rendered on a server had empty text inputs until the
page hydrated, because React Hook Form fills them in through their refs.
`field.defaultValue` closes that: it is part of the spread, so the input
starts with its text. A component that reads `field.value` gets
`defaultValue: undefined`, because React accepts only one of the two.

## 2026-12-19: hidden fields keep their value

`.meta({ hidden: true })` first meant "not part of the form at all", which
dropped the value: a required hidden `id` made a form impossible to submit,
and an optional one vanished on edit. Hidden now means "no control": the
value is carried from the record to the parsed data. To really drop a field,
`.omit()` it from the schema that the form uses.

## 2026-12-19: a form always says why it did not submit

A message that has no place on screen (a hidden field, a field the layout
left out) is shown by `form.FormError` with the name of the field. The
alternative, a submit button that does nothing, is the most common complaint
about schema-driven forms.

## 2026-12-19: `z.date()` is a calendar day in UTC

`<input type="date">` has no time and no zone, and `input.valueAsDate` reads
it as midnight UTC. `formValues` and `parseFormValues` follow that, so a
round trip is stable in every time zone. The cost: the time of an existing
`Date` is dropped, and a `Date` made from local midnight can show the day
before east of UTC. A moment in time is `z.iso.datetime()`.

## 2026-12-19: React Hook Form 7.88 is the minimum

Checked by running the tests against older versions: before 7.88 a `root`
message returned by a resolver is not kept, so form-level messages never
show.

## 2026-12-19: `zodify-forms` validates through the core, not `@hookform/resolvers`

React Hook Form holds the text state from `formValues`, and a small resolver
of our own calls `parseFormValues`. `zodResolver` would validate the raw
state, where numbers and dates are still text. One conversion path also means
a form rendered by `zodify-forms` and the same form posted to a server
(`parseFormData`) agree on every value and message.

## 2026-12-19: every component is optional

`createZodifyForms()` works without arguments and `Form` / `useForm` are
exported already bound to plain HTML controls. The original design required
five components before anything rendered. A form that works on the first try
matters more than keeping the HTML set out of the bundle (about 2 kB).

## 2026-12-19: "Required" for empty required fields

Zod's message for a missing value is "Invalid input: expected string,
received undefined". The parse functions replace it with `Required`
(configurable) through a per-parse error map, which has lower priority than
a message set on the schema.

## 2026-12-19: form state and parsing live in the core

`formValues`, `parseFormValues` and `parseFormData` were added to
`zod-to-fields` after the React, Vue and Svelte examples each needed the same
190 lines of schema-dependent helpers. What a form starts with and how its
text becomes values is knowledge about the schema, so it belongs next to
`describeSchema`.

The parse functions validate as well as convert, and return one result shape
with errors keyed by field path. A convert-only function would leave every
caller to map Zod issues to fields again.

## 2026-12-19: inputs hold text in the form state

Number and date fields keep the text of their input and are converted on
submit. Converting on every keystroke loses input such as `1.` and behaves
differently in each framework's controlled-input handling.

## 2026-12-19: the 0.1 API was removed, not deprecated

`createOptions`, `generateFields`, the field type guards and the `ztf`
namespace were removed in the same release that added `describeSchema`.
Reasons: one documented way to use the package, a build a third of the size,
and no `@types/react` peer dependency (it broke type checking for projects
without React when `skipLibCheck` is off). Version 0.2.0 had not been
published yet, so there was no intermediate release to keep compatible.

## 2026-12-19: built to be used by coding agents

The project wants agents to pick the library and succeed with it. In
practice: standard Zod instead of a private DSL, a small API, errors that
name the fix, JSDoc with examples on every export, an `llms.txt` in the
tarball, and examples that are tested. Details are in the design plan.

## 2026-12-19: examples are files, not adapter packages

React, Vue and Svelte are covered by tested example components in
`examples/`. A published adapter per framework is a standing maintenance
cost; an example of 150 lines shows the same thing and is what an agent
copies. React gets a real package (`zodify-forms`) because typed field slots
need one.

## 2026-12-19: conditional fields are discriminated unions

Fields that depend on another field are modelled with
`z.discriminatedUnion()`. There are no predicate functions in metadata.
Visibility and validation then come from the same place and cannot disagree.
The cost: a condition such as "show when age is over 18" needs the schema to
be restructured.

## 2026-12-18: `zodify-forms` design choices

Headless with a component map, React Hook Form for state, field config in
`.meta()`, typed field slots as the difference from existing schema-to-form
libraries, npm name `zodify-forms`. See the design plan.

## 2026-12-18: Changesets, npm only, trusted publishing

- **Changesets v3** replaced semantic-release with semantic-release-monorepo,
  which never produced a release here: the monorepo plugin hid the real error
  of another plugin and has had no release since early 2024. Changesets
  publishes only packages that have a changeset, which was the requirement.
- **npm only.** Publishing to GitHub Packages as well was dropped.
- **Trusted publishing (OIDC).** No npm token is stored. `bun publish` does
  not support OIDC, so the publish step uses the npm CLI.
- **One branch.** `main` only; there is no `dev` prerelease branch.

## 2026-12-18: tooling

Bun workspaces, Turborepo, TypeScript 7, tsdown, Biome, lefthook, `bun test`.
Chosen as a light, current stack in place of pnpm, tsup, ESLint with
Prettier, husky with lint-staged and Jest.

## 2026-12-18: Zod 4 through `zod/v4/core`

The library imports from `zod/v4/core` and reads `schema._zod.def`, as Zod's
guidance for library authors recommends. The peer range is
`^3.25.0 || ^4.0.0`, because 3.25 ships the v4 API under `zod/v4`. Zod 3
schemas are rejected with a clear error.
