# zod-to-fields examples

The same form, generated from one Zod schema with
[`zod-to-fields`](../packages/zod-to-fields), in React, Vue and Svelte. Each
example handles every kind of field node, including conditional fields
(`z.discriminatedUnion`) and arrays with rows that can be added and removed.

| Framework | Files                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| React 19  | [`src/react/SchemaForm.tsx`](./src/react/SchemaForm.tsx)                                                                  |
| Vue 3     | [`src/vue/SchemaForm.vue`](./src/vue/SchemaForm.vue), [`SchemaField.vue`](./src/vue/SchemaField.vue)                      |
| Svelte 5  | [`src/svelte/SchemaForm.svelte`](./src/svelte/SchemaForm.svelte), [`SchemaField.svelte`](./src/svelte/SchemaField.svelte) |

All three share [`src/shared/form-state.ts`](./src/shared/form-state.ts): the
starting state of a form, reading and writing a value by its path, converting
the text of inputs to the values the schema expects, and mapping Zod issues to
fields. It has no framework code, so copy it together with the component.

## How an example is built

1. `describeSchema(schema)` returns the root field node.
2. A recursive field component switches on `node.kind` and renders an input, a
   select, a checkbox, a group, a list of rows or the fields of the selected
   variant.
3. The form component keeps the state, and on submit validates it with the
   same schema: `schema.safeParse(parseValues(root, state))`.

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
