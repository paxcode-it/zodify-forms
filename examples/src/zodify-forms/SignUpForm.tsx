/**
 * The same form with `zodify-forms`, the React package built on
 * `zod-to-fields`. There is no field component to write: the form is
 * generated, and `useForm` gives typed slots to lay it out by hand.
 */
import type { ReactNode } from 'react'
import { useForm } from 'zodify-forms'
import { signupSchema } from '../schema'

type SignUpFormProps = {
  onSubmit: (values: unknown) => void
}

function SignUpForm({ onSubmit }: SignUpFormProps): ReactNode {
  const form = useForm({ schema: signupSchema })

  return (
    <form.Root onSubmit={onSubmit}>
      {/* Field names are checked against the schema. */}
      <form.Field name='email' />
      <form.Field name='age' />
      {/* Everything that was not placed by hand, in schema order. */}
      <form.Fields except={['email', 'age']} />
      <form.FormError />
      <form.Submit />
    </form.Root>
  )
}

export type { SignUpFormProps }
export { SignUpForm }
