<!--
  A form generated from a Zod schema with Svelte.

  `describeSchema` turns the schema into field nodes, `SchemaField` renders
  one node (and its children), and this component owns the state and
  validates with the same schema on submit.
-->
<script lang="ts">
import type { ZodType } from 'zod'
import { describeSchema } from 'zod-to-fields'
import {
  type Form,
  initialValue,
  parseValues,
  setAt,
  toErrors,
} from '../shared/form-state'
import SchemaField from './SchemaField.svelte'

type Props = {
  /** A `z.object()` or `z.discriminatedUnion()` schema. */
  schema: ZodType
  /** Called with the parsed output of the schema when the form is valid. */
  onSubmit: (values: unknown) => void
}

const { schema, onSubmit }: Props = $props()

const root = $derived(describeSchema(schema))

let values = $state.raw<unknown>()
let errors = $state.raw<Record<string, string>>({})

// Start over whenever a different schema is passed in.
$effect.pre(() => {
  values = initialValue(root)
  errors = {}
})

const form: Form = $derived({
  state: values,
  errors,
  setValue: (path, value) => {
    values = setAt(values, path, value)
  },
})

const submit = (event: SubmitEvent): void => {
  event.preventDefault()

  const result = schema.safeParse(parseValues(root, values))

  errors = result.success ? {} : toErrors(result.error)

  if (result.success) onSubmit(result.data)
}
</script>

<form novalidate onsubmit={submit}>
  <SchemaField node={root} path="" {form} />
  <button type="submit">Submit</button>
</form>
