import { describe, expect, it, mock } from 'bun:test'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { z } from 'zod'
import { Form } from '@/index'
import { signup } from './schema'

const input = (label: string): HTMLInputElement => screen.getByLabelText(label)

const setup = (ui: React.ReactNode) => {
  render(ui)

  return userEvent.setup()
}

const submit = (user: ReturnType<typeof userEvent.setup>): Promise<void> =>
  user.click(screen.getByRole('button', { name: 'Submit' }))

describe('<Form>', () => {
  it('renders a labelled control for every field', () => {
    setup(<Form schema={signup} onSubmit={() => {}} />)

    expect(input('E-mail').type).toBe('email')
    expect(input('E-mail').placeholder).toBe('you@example.com')
    expect(input('Age').type).toBe('number')
    expect(input('Age').min).toBe('18')
    expect(input('Newsletter').checked).toBe(true)
    expect(screen.getByRole('group', { name: 'Account' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Tags' })).toBeTruthy()
  })

  it('submits the output of the schema', async () => {
    const onSubmit = mock()
    const user = setup(<Form schema={signup} onSubmit={onSubmit} />)

    await user.type(input('E-mail'), 'jane@example.com')
    await user.type(input('Age'), '30')
    await user.click(input('Newsletter'))
    await submit(user)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({
      email: 'jane@example.com',
      age: 30,
      newsletter: false,
      account: { type: 'personal' },
      tags: [],
    })
  })

  it('shows validation messages instead of submitting', async () => {
    const onSubmit = mock()
    const user = setup(<Form schema={signup} onSubmit={onSubmit} />)

    await user.type(input('E-mail'), 'nope')
    await user.type(input('Age'), '12')
    await submit(user)

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2))
    expect(
      screen.getAllByRole('alert').map(alert => alert.textContent)
    ).toEqual([
      'Invalid email address',
      'Too small: expected number to be >=18',
    ])
    expect(input('E-mail').getAttribute('aria-invalid')).toBe('true')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('clears a message once the field is valid', async () => {
    const user = setup(<Form schema={signup} onSubmit={() => {}} />)

    await user.type(input('E-mail'), 'nope')
    await submit(user)
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(1))

    await user.clear(input('E-mail'))
    await user.type(input('E-mail'), 'jane@example.com')

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })

  it('shows the fields of the selected variant only', async () => {
    const onSubmit = mock()
    const user = setup(<Form schema={signup} onSubmit={onSubmit} />)

    expect(screen.queryByLabelText('Tax ID')).toBeNull()

    await user.type(input('E-mail'), 'jane@example.com')
    await user.selectOptions(screen.getByLabelText('Type'), 'Company')
    await user.type(input('Tax ID'), 'PL123')
    await submit(user)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      account: { type: 'company', taxId: 'PL123' },
    })

    await user.selectOptions(screen.getByLabelText('Type'), 'Personal')
    await submit(user)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    expect(screen.queryByLabelText('Tax ID')).toBeNull()
    expect(onSubmit.mock.calls[1]?.[0]).toMatchObject({
      account: { type: 'personal' },
    })
  })

  it('adds and removes array rows', async () => {
    const onSubmit = mock()
    const user = setup(<Form schema={signup} onSubmit={onSubmit} />)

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

    await submit(user)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      tags: [{ name: 'second' }],
    })
  })

  it('shows the message of an invalid row', async () => {
    const user = setup(<Form schema={signup} onSubmit={() => {}} />)

    await user.type(input('E-mail'), 'jane@example.com')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await submit(user)

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(1))
    expect(input('Name').getAttribute('aria-invalid')).toBe('true')
  })

  it('starts from default values', () => {
    setup(
      <Form
        schema={signup}
        defaultValues={{
          email: 'jane@example.com',
          age: 41,
          account: { type: 'company', taxId: 'PL123' },
          tags: [{ name: 'vip' }],
        }}
        onSubmit={() => {}}
      />
    )

    expect(input('E-mail').value).toBe('jane@example.com')
    expect(input('Age').value).toBe('41')
    expect(input('Tax ID').value).toBe('PL123')
    expect(input('Name').value).toBe('vip')
  })

  it('renders the text of the submit button from its children', () => {
    setup(
      <Form schema={signup} onSubmit={() => {}}>
        Create account
      </Form>
    )

    expect(screen.getByRole('button', { name: 'Create account' })).toBeTruthy()
  })

  it('renders every kind of field', async () => {
    enum Level {
      Low = 1,
      High = 2,
    }

    const schema = z.object({
      name: z.string().max(20).describe('As on your ID'),
      website: z.url().optional(),
      level: z.enum(Level),
      size: z.enum(['s', 'm']).optional(),
      born: z.iso.date(),
      sizes: z.array(z.enum(['s', 'm', 'l'])),
      nicknames: z.array(z.string()),
      address: z.object({ city: z.string() }),
    })
    const onSubmit = mock()
    const user = setup(<Form schema={schema} onSubmit={onSubmit} />)

    expect(input('Name').maxLength).toBe(20)
    expect(screen.getByText('As on your ID')).toBeTruthy()
    expect(input('Website').type).toBe('url')
    expect(input('Born').type).toBe('date')

    await user.type(input('Name'), 'Jane')
    await user.selectOptions(screen.getByLabelText('Level'), 'High')
    await user.type(input('Born'), '2000-01-02')
    await user.click(input('S'))
    await user.click(input('L'))
    await user.click(
      screen.getAllByRole('button', { name: 'Add' })[0] as HTMLElement
    )
    await user.type(input('Nicknames 1'), 'JJ')
    await user.type(input('City'), 'Kraków')
    await submit(user)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({
      name: 'Jane',
      level: 2,
      born: '2000-01-02',
      sizes: ['s', 'l'],
      nicknames: ['JJ'],
      address: { city: 'Kraków' },
    })
  })

  it('renders a yes/no union as a checkbox', async () => {
    const schema = z.discriminatedUnion('isCompany', [
      z.object({ isCompany: z.literal(false) }),
      z.object({ isCompany: z.literal(true), taxId: z.string() }),
    ])
    const onSubmit = mock()
    const user = setup(<Form schema={schema} onSubmit={onSubmit} />)

    expect(input('Is company').type).toBe('checkbox')
    expect(screen.queryByLabelText('Tax id')).toBeNull()

    await user.click(input('Is company'))
    await user.type(input('Tax id'), 'PL123')
    await submit(user)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({
      isCompany: true,
      taxId: 'PL123',
    })
  })

  it('shows a message for the form as a whole', async () => {
    const schema = z
      .object({ password: z.string(), repeat: z.string() })
      .refine(value => value.password === value.repeat, 'Passwords differ')
    const user = setup(<Form schema={schema} onSubmit={() => {}} />)

    await user.type(input('Password'), 'a')
    await user.type(input('Repeat'), 'b')
    await submit(user)

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe('Passwords differ')
    )
  })
})
