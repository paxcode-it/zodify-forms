import { createZodifyForms } from '@/create'
import type { FieldComponents, ZodifyForms } from '@/types'

const html: ZodifyForms<keyof FieldComponents> = createZodifyForms()

/**
 * A complete form generated from a Zod schema, rendered with plain HTML
 * controls. Use `createZodifyForms` to render with your own components.
 *
 * @example
 * const schema = z.object({ email: z.email(), agree: z.boolean() })
 *
 * <Form schema={schema} onSubmit={values => save(values)} />
 */
const Form: ZodifyForms<keyof FieldComponents>['Form'] = html.Form

/**
 * The parts of a form, to lay out yourself, rendered with plain HTML
 * controls. Use `createZodifyForms` to render with your own components.
 *
 * @example
 * const form = useForm({ schema })
 *
 * <form.Root onSubmit={values => save(values)}>
 *   <form.Field name="email" label="Work e-mail" />
 *   <form.Fields except={['email']} />
 *   <form.Submit>Save</form.Submit>
 * </form.Root>
 */
const useForm: ZodifyForms<keyof FieldComponents>['useForm'] = html.useForm

export type { ZodifyFormsOptions } from '@/create'
export { createZodifyForms } from '@/create'
export { htmlComponents, htmlLayout, inputAttributes } from '@/html'
export type * from '@/types'
export { Form, useForm }
