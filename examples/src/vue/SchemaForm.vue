<!--
  A form generated from a Zod schema with Vue.

  `describeSchema` turns the schema into field nodes, `SchemaField` renders
  one node (and its children), and this component owns the state and
  validates with the same schema on submit.
-->
<script setup lang="ts">
import { reactive } from 'vue'
import type { ZodType } from 'zod'
import { describeSchema, formValues, parseFormValues } from 'zod-to-fields'
import { type Form, setAt } from '../shared/form-state'
import SchemaField from './SchemaField.vue'

const props = defineProps<{
  /** A `z.object()` or `z.discriminatedUnion()` schema. */
  schema: ZodType
}>()

const emit = defineEmits<{
  /** Emitted with the parsed output of the schema when the form is valid. */
  submit: [values: unknown]
}>()

const root = describeSchema(props.schema)

const form: Form = reactive({
  state: formValues(props.schema),
  errors: {},
  setValue: (path: string, value: unknown) => {
    form.state = setAt(form.state, path, value)
  },
})

const submit = (): void => {
  const result = parseFormValues(props.schema, form.state)

  form.errors = result.success ? {} : result.errors

  if (result.success) emit('submit', result.data)
}
</script>

<template>
  <form novalidate @submit.prevent="submit">
    <SchemaField :node="root" path="" :form="form" />
    <button type="submit">Submit</button>
  </form>
</template>
