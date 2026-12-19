import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { mount } from 'svelte'
import { createApp } from 'vue'
import { SchemaForm as ReactSchemaForm } from './react/SchemaForm'
import { signupSchema } from './schema'
import SvelteSchemaForm from './svelte/SchemaForm.svelte'
import { ToolApproval } from './tool-approval/ToolApproval'
import { refundTool } from './tool-approval/tools'
import VueSchemaForm from './vue/SchemaForm.vue'
import { SignUpForm } from './zodify-forms/SignUpForm'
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

createRoot(element('zodify-forms')).render(
  createElement(SignUpForm, { onSubmit: show('zodify-forms') })
)

createRoot(element('tool-approval')).render(
  createElement(ToolApproval, {
    tool: refundTool,
    input: {
      orderId: 'A-1042',
      amount: 250,
      reason: 'damaged',
      notify: { channel: 'email', address: 'jane@example.com' },
    },
    onApprove: show('Tool call approved'),
    onReject: () => show('Tool call rejected')(null),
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
