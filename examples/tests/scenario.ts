import { screen } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { parseFormData } from 'zod-to-fields'
import { signupSchema } from '../src/schema'

type Mount = (onSubmit: (values: unknown) => void) => unknown

const input = (label: string): HTMLInputElement => screen.getByLabelText(label)

/**
 * The behaviour every example has to show for `signupSchema`. Each framework
 * runs the same tests against its own component.
 */
const describeSchemaForm = (name: string, mount: Mount): void => {
  const setup = async () => {
    const onSubmit = vi.fn()

    await mount(onSubmit)

    return { onSubmit, user: userEvent.setup() }
  }

  describe(name, () => {
    it('renders a labelled control for every field', async () => {
      await setup()

      expect(input('E-mail').type).toBe('email')
      expect(input('E-mail').placeholder).toBe('you@example.com')
      expect(input('Age').type).toBe('number')
      expect(input('Newsletter').checked).toBe(true)
      expect(screen.getByRole('group', { name: 'Account' })).toBeTruthy()
      expect(screen.getByRole('group', { name: 'Tags' })).toBeTruthy()
    })

    it('submits the parsed values', async () => {
      const { onSubmit, user } = await setup()

      await user.type(input('E-mail'), 'jane@example.com')
      await user.type(input('Age'), '30')
      await user.click(input('Newsletter'))
      await user.click(screen.getByRole('button', { name: 'Submit' }))

      expect(onSubmit).toHaveBeenCalledWith({
        email: 'jane@example.com',
        age: 30,
        newsletter: false,
        account: { type: 'personal' },
        tags: [],
      })
    })

    it('shows validation messages instead of submitting', async () => {
      const { onSubmit, user } = await setup()

      await user.type(input('E-mail'), 'nope')
      await user.type(input('Age'), '12')
      await user.click(screen.getByRole('button', { name: 'Submit' }))

      expect(onSubmit).not.toHaveBeenCalled()
      expect(
        screen.getAllByRole('alert').map(alert => alert.textContent)
      ).toEqual([
        'Invalid email address',
        'Too small: expected number to be >=18',
      ])
      expect(input('E-mail').getAttribute('aria-invalid')).toBe('true')
    })

    it('shows the fields of the selected variant only', async () => {
      const { onSubmit, user } = await setup()

      expect(screen.queryByLabelText('Tax ID')).toBeNull()

      await user.type(input('E-mail'), 'jane@example.com')
      await user.selectOptions(screen.getByLabelText('Type'), 'Company')
      await user.type(input('Tax ID'), 'PL123')
      await user.click(screen.getByRole('button', { name: 'Submit' }))

      expect(onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          account: { type: 'company', taxId: 'PL123' },
        })
      )

      await user.selectOptions(screen.getByLabelText('Type'), 'Personal')
      await user.click(screen.getByRole('button', { name: 'Submit' }))

      expect(screen.queryByLabelText('Tax ID')).toBeNull()
      expect(onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ account: { type: 'personal' } })
      )
    })

    it('names its controls so the form can be read as FormData', async () => {
      const { onSubmit, user } = await setup()

      await user.type(input('E-mail'), 'jane@example.com')
      await user.type(input('Age'), '30')
      await user.selectOptions(screen.getByLabelText('Type'), 'Company')
      await user.type(input('Tax ID'), 'PL123')
      await user.click(screen.getByRole('button', { name: 'Add' }))
      await user.type(input('Name'), 'vip')
      await user.click(screen.getByRole('button', { name: 'Submit' }))

      const form = input('E-mail').form

      if (!form) throw new Error('the input is not inside a form')

      const result = parseFormData(signupSchema, new FormData(form))

      expect(result.success).toBe(true)
      expect(onSubmit).toHaveBeenCalledWith(result.success && result.data)
    })

    it('adds and removes array rows', async () => {
      const { onSubmit, user } = await setup()

      await user.type(input('E-mail'), 'jane@example.com')
      await user.click(screen.getByRole('button', { name: 'Add' }))
      await user.click(screen.getByRole('button', { name: 'Add' }))

      const names = screen.getAllByLabelText('Name')

      await user.type(names[0] as HTMLElement, 'first')
      await user.type(names[1] as HTMLElement, 'second')
      await user.click(
        screen.getAllByRole('button', { name: 'Remove' })[0] as HTMLElement
      )

      expect(screen.getAllByLabelText('Name')).toHaveLength(1)
      expect(input('Name').value).toBe('second')

      await user.click(screen.getByRole('button', { name: 'Submit' }))

      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ tags: [{ name: 'second' }] })
      )
    })
  })
}

export { describeSchemaForm }
