/**
 * The examples of the README, as running code. When one of these changes,
 * change the README with it.
 */
import { describe, expect, it, mock } from 'bun:test'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { z } from 'zod'
import {
  createZodifyForms,
  type EnumFieldProps,
  Form,
  inputAttributes,
  type StringFieldProps,
  useForm,
} from 'zodify-forms'

const input = (label: string): HTMLInputElement => screen.getByLabelText(label)

describe('README: quick start', () => {
  const schema = z.object({
    email: z.email().meta({ label: 'E-mail', placeholder: 'you@example.com' }),
    age: z.number().min(18).optional(),
    role: z.enum(['admin', 'user']).default('user'),
    newsletter: z.boolean().default(false),
  })

  it('renders and submits the generated form', async () => {
    const save = mock()
    const user = userEvent.setup()

    render(<Form schema={schema} onSubmit={values => save(values)} />)

    await user.type(input('E-mail'), 'jane@example.com')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() =>
      expect(save.mock.calls[0]?.[0]).toEqual({
        email: 'jane@example.com',
        role: 'user',
        newsletter: false,
      })
    )
  })

  it('lays the form out with slots', () => {
    function Profile(): ReactNode {
      const form = useForm({ schema, defaultValues: { role: 'admin' } })

      return (
        <form.Root onSubmit={() => {}} className='profile'>
          <div className='grid'>
            <form.Field name='email' />
            <form.Field name='role' label='Access level' />
          </div>
          <form.Fields except={['email', 'role']} />
          <form.FormError />
          <form.Submit>Save</form.Submit>
        </form.Root>
      )
    }

    render(<Profile />)

    expect(screen.getByLabelText<HTMLSelectElement>('Access level').value).toBe(
      'admin'
    )
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy()
  })
})

describe('README: your own components', () => {
  function TextField({
    field,
    id,
    label,
    description,
    error,
    node,
  }: StringFieldProps): ReactNode {
    return (
      <div className='field'>
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          className='input'
          {...inputAttributes(node)}
          {...field}
          aria-invalid={error ? true : undefined}
        />
        {description ? <p className='hint'>{description}</p> : null}
        {error ? (
          <p className='error' role='alert'>
            {error}
          </p>
        ) : null}
      </div>
    )
  }

  function RadioGroup({ field, label, node }: EnumFieldProps): ReactNode {
    return (
      <fieldset>
        <legend>{label}</legend>
        {node.options.map(option => (
          <label key={String(option.value)}>
            <input
              type='radio'
              name={field.name}
              checked={field.value === option.value}
              onChange={() => field.onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </fieldset>
    )
  }

  const forms = createZodifyForms({
    components: {
      string: TextField,
      radio: RadioGroup,
    },
  })

  it('renders fields with them', async () => {
    const schema = z.object({
      name: z.string().describe('As on your ID'),
      plan: z.enum(['free', 'team']).meta({ component: 'radio' }),
    })
    const save = mock()
    const user = userEvent.setup()

    render(<forms.Form schema={schema} onSubmit={save} />)

    expect(input('Name').className).toBe('input')
    expect(screen.getByText('As on your ID').className).toBe('hint')

    await user.type(input('Name'), 'Jane')
    await user.click(screen.getByLabelText('Team'))
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() =>
      expect(save.mock.calls[0]?.[0]).toEqual({ name: 'Jane', plan: 'team' })
    )
  })
})

describe('README: conditional fields and arrays', () => {
  it('renders both from the schema', async () => {
    const schema = z.object({
      contact: z.discriminatedUnion('by', [
        z.object({ by: z.literal('email'), address: z.email() }),
        z.object({ by: z.literal('phone'), number: z.string() }),
      ]),
      guests: z.array(z.object({ name: z.string() })).max(4),
    })
    const save = mock()
    const user = userEvent.setup()

    render(<Form schema={schema} onSubmit={save} />)

    expect(screen.queryByLabelText('Number')).toBeNull()

    await user.selectOptions(screen.getByLabelText('By'), 'Phone')
    await user.type(input('Number'), '123')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await user.type(input('Name'), 'Sam')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() =>
      expect(save.mock.calls[0]?.[0]).toEqual({
        contact: { by: 'phone', number: '123' },
        guests: [{ name: 'Sam' }],
      })
    )
  })
})
