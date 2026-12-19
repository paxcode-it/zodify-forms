import { describe, expect, it, mock, spyOn } from 'bun:test'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { z } from 'zod'
import { useForm } from '@/index'
import { signup } from './schema'

const input = (label: string): HTMLInputElement => screen.getByLabelText(label)

const labels = (): string[] =>
  [...document.querySelectorAll('label')].map(label => label.textContent ?? '')

describe('useForm slots', () => {
  it('places fields by name and renders the rest', async () => {
    const onSubmit = mock()

    function SignUp(): ReactNode {
      const form = useForm({ schema: signup })

      return (
        <form.Root onSubmit={onSubmit} aria-label='Sign up'>
          <div data-testid='row'>
            <form.Field name='newsletter' />
            <form.Field name='email' label='Work e-mail' />
          </div>
          <form.Fields except={['email', 'newsletter']} />
          <form.Submit>Create account</form.Submit>
        </form.Root>
      )
    }

    render(<SignUp />)
    const user = userEvent.setup()

    expect(screen.getByRole('form', { name: 'Sign up' })).toBeTruthy()
    expect(labels()).toEqual(['Newsletter', 'Work e-mail', 'Age', 'Type'])
    expect(screen.getByTestId('row').contains(input('Work e-mail'))).toBe(true)

    await user.type(input('Work e-mail'), 'jane@example.com')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      email: 'jane@example.com',
    })
  })

  it('renders only the listed fields', () => {
    function Part(): ReactNode {
      const form = useForm({ schema: signup })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Fields only={['age', 'email']} />
        </form.Root>
      )
    }

    render(<Part />)

    expect(labels()).toEqual(['E-mail', 'Age'])
  })

  it('overrides the description and the placeholder of a slot', () => {
    function Part(): ReactNode {
      const form = useForm({ schema: signup })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field
            name='email'
            description='We never share it'
            placeholder='name@company.com'
          />
        </form.Root>
      )
    }

    render(<Part />)

    expect(input('E-mail').placeholder).toBe('name@company.com')
    expect(screen.getByText('We never share it')).toBeTruthy()
  })

  it('places nested fields and whole groups by path', () => {
    const schema = z.object({
      address: z.object({ city: z.string(), zip: z.string() }),
      contact: z.object({ phone: z.string() }),
    })

    function Part(): ReactNode {
      const form = useForm({
        schema,
        defaultValues: { address: { city: 'Kraków' } },
      })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name='address.city' />
          <form.Field name='contact' label='How to reach you' />
        </form.Root>
      )
    }

    render(<Part />)

    expect(input('City').value).toBe('Kraków')
    expect(screen.queryByLabelText('Zip')).toBeNull()
    expect(screen.getByRole('group', { name: 'How to reach you' })).toBeTruthy()
    expect(input('Phone')).toBeTruthy()
  })

  it('places a field of an array row', () => {
    function Part(): ReactNode {
      const form = useForm({
        schema: signup,
        defaultValues: { tags: [{ name: 'a' }, { name: 'b' }] },
      })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name='tags.1.name' label='Second tag' />
        </form.Root>
      )
    }

    render(<Part />)

    expect(input('Second tag').value).toBe('b')
  })

  it('shows a field of a variant only while the variant is selected', async () => {
    function Part(): ReactNode {
      const form = useForm({ schema: signup })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name='account.type' label='Account type' />
          <form.Field name='account.taxId' />
        </form.Root>
      )
    }

    render(<Part />)
    const user = userEvent.setup()

    expect(screen.queryByLabelText('Tax ID')).toBeNull()

    await user.selectOptions(screen.getByLabelText('Account type'), 'Company')

    expect(input('Tax ID')).toBeTruthy()

    await user.selectOptions(screen.getByLabelText('Account type'), 'Personal')

    expect(screen.queryByLabelText('Tax ID')).toBeNull()
  })

  it('names the known fields when a field does not exist', () => {
    const error = spyOn(console, 'error').mockImplementation(() => {})

    function Part(): ReactNode {
      const form = useForm({ schema: signup })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name={'emial' as never} />
        </form.Root>
      )
    }

    expect(() => render(<Part />)).toThrow(
      'Unknown field "emial". Fields of this form: email, age, newsletter, account, tags.'
    )

    error.mockRestore()
  })

  it('resets to the defaults or to new values', async () => {
    function Part(): ReactNode {
      const form = useForm({
        schema: signup,
        defaultValues: { email: 'first@example.com' },
      })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name='email' />
          <form.Field name='age' />
          <button type='button' onClick={() => form.reset()}>
            Reset
          </button>
          <button
            type='button'
            onClick={() => form.reset({ email: 'new@example.com', age: 50 })}
          >
            Load
          </button>
        </form.Root>
      )
    }

    render(<Part />)
    const user = userEvent.setup()

    await user.clear(input('E-mail'))
    await user.type(input('E-mail'), 'typed@example.com')
    await user.click(screen.getByRole('button', { name: 'Reset' }))

    expect(input('E-mail').value).toBe('first@example.com')

    await user.click(screen.getByRole('button', { name: 'Load' }))

    expect(input('E-mail').value).toBe('new@example.com')
    expect(input('Age').value).toBe('50')
  })

  it('exposes React Hook Form as an escape hatch', async () => {
    function Part(): ReactNode {
      const form = useForm({ schema: signup })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name='email' />
          <button
            type='button'
            onClick={() => form.rhf.setValue('email', 'set@example.com')}
          >
            Fill
          </button>
        </form.Root>
      )
    }

    render(<Part />)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Fill' }))

    expect(input('E-mail').value).toBe('set@example.com')
  })

  it('disables the submit button while onSubmit is running', async () => {
    let finish = (): void => {}
    const onSubmit = (): Promise<void> =>
      new Promise(resolve => {
        finish = resolve
      })

    function Part(): ReactNode {
      const form = useForm({ schema: z.object({ name: z.string() }) })

      return (
        <form.Root onSubmit={onSubmit}>
          <form.Fields />
          <form.Submit />
        </form.Root>
      )
    }

    render(<Part />)
    const user = userEvent.setup()
    const button = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Submit',
    })

    await user.type(input('Name'), 'Jane')
    await user.click(button)

    await waitFor(() => expect(button.disabled).toBe(true))

    finish()

    await waitFor(() => expect(button.disabled).toBe(false))
  })

  it('keeps what was typed when the component renders again', async () => {
    function Part(): ReactNode {
      const form = useForm({ schema: signup })
      const { isDirty } = form.rhf.formState

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name='email' />
          <output>{isDirty ? 'changed' : 'untouched'}</output>
        </form.Root>
      )
    }

    render(<Part />)
    const user = userEvent.setup()
    const before = input('E-mail')

    await user.type(before, 'jane@example.com')

    expect(screen.getByText('changed')).toBeTruthy()
    // The same DOM node: the field was not remounted by the re-render.
    expect(input('E-mail')).toBe(before)
    expect(input('E-mail').value).toBe('jane@example.com')
  })

  it('types names, values and field lists against the schema', () => {
    function Part(): ReactNode {
      const form = useForm({ schema: signup })

      return (
        <form.Root
          onSubmit={values => {
            const email: string = values.email
            // @ts-expect-error age is a number or undefined, not a string
            const age: string = values.age

            return void [email, age]
          }}
        >
          <form.Field name='account.type' />
          <form.Field name='tags.0.name' />
          {/* @ts-expect-error not a field of the schema */}
          <form.Field name='emial' />
          {/* @ts-expect-error not a field of a tag */}
          <form.Field name='tags.0.title' />
          {/* @ts-expect-error not a registered component */}
          <form.Field name='email' component='slider' />
          {/* @ts-expect-error not a top-level field */}
          <form.Fields except={['taxId']} />
        </form.Root>
      )
    }

    expect(Part).toBeDefined()
  })
})
