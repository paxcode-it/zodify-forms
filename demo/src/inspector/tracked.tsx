/**
 * The shadcn/ui bindings from `forms.tsx`, each wrapped in a `RenderFrame`.
 * Only the demo needs this file: an app uses `forms.tsx` as it is.
 */
import type { ComponentType, ReactNode } from 'react'
import { createZodifyForms, type LayoutComponents } from 'zodify-forms'

import { components, layout } from '@/forms'
import { RenderFrame } from './RenderFrame'

type FieldLike = { field: { name: string }; label: string }

// biome-ignore lint/suspicious/noExplicitAny: wraps field components of every value type
const framed = <Props extends FieldLike>(Component: ComponentType<any>) =>
  function Framed(props: Props): ReactNode {
    return (
      <RenderFrame id={props.field.name} label={props.label}>
        <Component {...props} />
      </RenderFrame>
    )
  }

const trackedComponents = Object.fromEntries(
  Object.entries(components).map(([name, Component]) => [
    name,
    framed(Component),
  ])
) as typeof components

const Group = layout.object
const Submit = layout.submit

const trackedLayout: LayoutComponents = {
  ...layout,
  object: props => (
    <RenderFrame
      id={`group:${props.node.path}`}
      label={`${props.label} (group)`}
    >
      <Group {...props} />
    </RenderFrame>
  ),
  submit: props => (
    <RenderFrame id='submit' label='Submit button'>
      <Submit {...props} />
    </RenderFrame>
  ),
}

export const { useForm } = createZodifyForms({
  components: trackedComponents,
  layout: trackedLayout,
})
