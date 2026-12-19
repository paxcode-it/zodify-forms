import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { createZodifyForms, type StringFieldProps } from 'zodify-forms'

function Textarea({ field, id, label }: StringFieldProps): React.ReactNode {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} {...field} />
    </div>
  )
}

const forms = createZodifyForms({ components: { textarea: Textarea } })

// Registering the forms object types `.meta({ component })` for every schema
// in the program. This folder is its own TypeScript project, so the other
// tests keep the unregistered behaviour.
declare module 'zodify-forms' {
  interface Register {
    forms: typeof forms
  }
}

describe('Register', () => {
  it('types the component names in schema metadata', () => {
    const schema = z.object({
      bio: z.string().meta({ component: 'textarea' }),
      name: z.string().meta({ component: 'string' }),
      // @ts-expect-error not a registered component
      nick: z.string().meta({ component: 'markdown' }),
    })

    expect(Object.keys(schema.shape)).toEqual(['bio', 'name', 'nick'])
  })
})
