import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { mount } from 'svelte'
import { createApp } from 'vue'
import { SchemaForm as ReactSchemaForm } from './react/SchemaForm'
import { signupSchema } from './schema'
import SvelteSchemaForm from './svelte/SchemaForm.svelte'
import VueSchemaForm from './vue/SchemaForm.vue'
import './style.css'

const element = (id: string): HTMLElement => {
  const found = document.getElementById(id)

  if (!found) throw new Error(`#${id} is missing from index.html`)

  return found
}

const show =
  (framework: string) =>
  (values: unknown): void => {
    element('output').textContent =
      `${framework}\n${JSON.stringify(values, null, 2)}`
  }

createRoot(element('react')).render(
  createElement(ReactSchemaForm, {
    schema: signupSchema,
    onSubmit: show('React'),
  })
)

createApp(VueSchemaForm, {
  schema: signupSchema,
  onSubmit: show('Vue'),
}).mount(element('vue'))

mount(SvelteSchemaForm, {
  target: element('svelte'),
  props: { schema: signupSchema, onSubmit: show('Svelte') },
})
