<!-- Renders one field node. Objects, arrays and unions render their children with this same component. -->
<script setup lang="ts">
import { computed, useId } from 'vue'
import { type FieldNode, formValues } from 'zod-to-fields'
import { type Form, getAt, inputType, joinPath } from '../shared/form-state'

const props = defineProps<{ node: FieldNode; path: string; form: Form }>()

const id = useId()
const value = computed(() => getAt(props.form.state, props.path))
const error = computed(() => props.form.errors[props.path])
const rows = computed(() => (value.value as unknown[] | undefined) ?? [])

/** Path of the field that selects the variant of a union. */
const discriminatorPath = computed(() =>
  props.node.kind === 'union'
    ? joinPath(props.path, props.node.discriminator.key)
    : props.path
)

/** Fields of the variant that is selected in a union. */
const variantFields = computed((): FieldNode[] => {
  const { node } = props

  if (node.kind !== 'union') return []

  const selected = getAt(props.form.state, discriminatorPath.value)

  return node.variants.find(variant => variant.value === selected)?.fields ?? []
})

// Choosing a variant replaces the whole value of the union, so fields of the
// previous variant do not linger in the state.
const chooseVariant = computed(
  (): Form => ({
    ...props.form,
    setValue: (_path, next) => {
      if (props.node.kind === 'union') {
        props.form.setValue(
          props.path,
          formValues(props.node, { [props.node.discriminator.key]: next })
        )
      }
    },
  })
)

// Option values can be numbers or booleans, while a <select> only knows
// text, so options are matched by the text of their value.
const selectOption = (event: Event): void => {
  const { node } = props
  const text = (event.target as HTMLSelectElement).value

  if (node.kind === 'enum') {
    props.form.setValue(
      props.path,
      node.options.find(option => String(option.value) === text)?.value
    )
  }
}

const setText = (event: Event): void =>
  props.form.setValue(props.path, (event.target as HTMLInputElement).value)

const setChecked = (event: Event): void =>
  props.form.setValue(props.path, (event.target as HTMLInputElement).checked)

const setFile = (event: Event): void =>
  props.form.setValue(props.path, (event.target as HTMLInputElement).files?.[0])

const addRow = (): void => {
  if (props.node.kind === 'array') {
    props.form.setValue(props.path, [
      ...rows.value,
      formValues(props.node.element),
    ])
  }
}

const removeRow = (index: number): void =>
  props.form.setValue(
    props.path,
    rows.value.filter((_row, other) => other !== index)
  )
</script>

<template>
  <fieldset v-if="node.kind === 'object'">
    <legend v-if="node.label">{{ node.label }}</legend>
    <SchemaField
      v-for="field in node.fields"
      :key="field.key"
      :node="field"
      :path="joinPath(path, field.key)"
      :form="form"
    />
  </fieldset>

  <fieldset v-else-if="node.kind === 'union'">
    <legend v-if="node.label">{{ node.label }}</legend>
    <SchemaField
      :node="node.discriminator"
      :path="discriminatorPath"
      :form="chooseVariant"
    />
    <SchemaField
      v-for="field in variantFields"
      :key="field.key"
      :node="field"
      :path="joinPath(path, field.key)"
      :form="form"
    />
  </fieldset>

  <fieldset v-else-if="node.kind === 'array'">
    <legend>{{ node.label }}</legend>
    <div v-for="(_row, index) in rows" :key="index">
      <template v-if="node.element.kind === 'object'">
        <SchemaField
          v-for="field in node.element.fields"
          :key="field.key"
          :node="field"
          :path="joinPath(joinPath(path, index), field.key)"
          :form="form"
        />
      </template>
      <SchemaField
        v-else
        :node="node.element"
        :path="joinPath(path, index)"
        :form="form"
      />
      <button type="button" @click="removeRow(index)">Remove</button>
    </div>
    <button type="button" @click="addRow">Add</button>
    <p v-if="error" role="alert">{{ error }}</p>
  </fieldset>

  <div v-else-if="node.kind === 'boolean'">
    <input
      :id="id"
      :name="path"
      type="checkbox"
      :checked="value === true"
      @change="setChecked"
    />
    <label :for="id">{{ node.label }}</label>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>

  <div v-else-if="node.kind === 'enum'">
    <label :for="id">{{ node.label }}</label>
    <select
      :id="id"
      :name="path"
      :value="String(value ?? '')"
      :aria-invalid="error ? true : undefined"
      @change="selectOption"
    >
      <option v-if="!node.required" value="">—</option>
      <option
        v-for="option in node.options"
        :key="String(option.value)"
        :value="String(option.value)"
      >
        {{ option.label }}
      </option>
    </select>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>

  <!-- A file input cannot be given a value, so it only reports changes. -->
  <div v-else-if="node.kind === 'file'">
    <label :for="id">{{ node.label }}</label>
    <input
      :id="id"
      :name="path"
      type="file"
      :accept="node.accept?.join(',')"
      :aria-invalid="error ? true : undefined"
      @change="setFile"
    />
    <p v-if="error" role="alert">{{ error }}</p>
  </div>

  <div v-else>
    <label :for="id">{{ node.label }}</label>
    <input
      :id="id"
      :name="path"
      :type="inputType(node)"
      :value="String(value ?? '')"
      :placeholder="node.meta.placeholder"
      :aria-required="node.required"
      :aria-invalid="error ? true : undefined"
      @input="setText"
    />
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>
