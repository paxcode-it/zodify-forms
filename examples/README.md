# zod-to-fields examples

The same form, generated from one Zod schema with
[`zod-to-fields`](../packages/zod-to-fields), in React, Vue and Svelte. Each
example handles every kind of field node, including conditional fields
(`z.discriminatedUnion`) and arrays with rows that can be added and removed.

| Framework                 | Files                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| React 19                  | [`src/react/SchemaForm.tsx`](./src/react/SchemaForm.tsx)                                                                  |
| Vue 3                     | [`src/vue/SchemaForm.vue`](./src/vue/SchemaForm.vue), [`SchemaField.vue`](./src/vue/SchemaField.vue)                      |
| Svelte 5                  | [`src/svelte/SchemaForm.svelte`](./src/svelte/SchemaForm.svelte), [`SchemaField.svelte`](./src/svelte/SchemaField.svelte) |
| React with `zodify-forms` | [`src/zodify-forms/SignUpForm.tsx`](./src/zodify-forms/SignUpForm.tsx)                                                    |

All three share [`src/shared/form-state.ts`](./src/shared/form-state.ts):
reading and writing a value of the form state by its path, and choosing the
`type` of an `<input>`. It has no framework code, so copy it together with the
component. Everything that depends on the schema comes from `zod-to-fields`.

The first three use only the core and show what it takes to build a form
renderer yourself. The last one uses [`zodify-forms`](../packages/zodify-forms),
where that renderer is the library: the whole file is a schema and a few
slots.

## Reviewing an AI tool call

Agent SDKs describe the input of a tool with a Zod schema.
[`src/tool-approval/ToolApproval.tsx`](./src/tool-approval/ToolApproval.tsx)
renders that schema as a form filled with the arguments a model proposed, so
a person can correct them and approve or reject the call. The tool only runs
with arguments that pass its own schema. The component is about 30 lines and
works for any tool.

## How an example is built

1. `describeSchema(schema)` returns the root field node.
2. A recursive field component switches on `node.kind` and renders an input, a
   select, a checkbox, a group, a list of rows or the fields of the selected
   variant.
3. The form component starts from `formValues(schema)` and on submit calls
   `parseFormValues(schema, state)`, which returns the typed data or the
   message of every invalid field.
4. Every control has the dot path of its field as `name`, so the same form
   can be posted and read with `parseFormData(schema, formData)` on a server.

Use it like this (React shown, the others take the same two inputs):

```tsx
;<SchemaForm schema={signupSchema} onSubmit={values => save(values)} />
```

## Run

```bash
bun install
bun run build                      # builds zod-to-fields, which the examples import
bun run --cwd examples dev         # all three forms side by side
bun run --cwd examples test        # the same behaviour tests for every framework
bun run --cwd examples typecheck   # vue-tsc and svelte-check
```

The tests in [`tests/scenario.ts`](./tests/scenario.ts) describe the behaviour
once and run it against each framework.

This workspace uses TypeScript 6, because `vue-tsc` does not support
TypeScript 7 yet. The packages themselves are built with TypeScript 7.
