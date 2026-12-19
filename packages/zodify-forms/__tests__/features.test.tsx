import { describe, expect, it, mock } from 'bun:test'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createContext, useContext, useState } from 'react'
import { z } from 'zod'
import {
  type ArrayFieldName,
  createZodifyForms,
  type FileFieldProps,
  Form,
  type Translate,
  useForm,
} from '@/index'

const input = (label: string): HTMLInputElement => screen.getByLabelText(label)

const setup = (ui: React.ReactNode) => {
  render(ui)

  return userEvent.setup()
}

const submit = (user: ReturnType<typeof userEvent.setup>): Promise<void> =>
  user.click(screen.getByRole('button', { name: 'Submit' }))

const alerts = (): string[] =>
  screen.queryAllByRole('alert').map(alert => alert.textContent ?? '')

describe('schemas with async checks', () => {
  it('are validated on submit', async () => {
    const schema = z.object({
      email: z.email().refine(async email => email !== 'taken@example.com', {
        error: 'Already registered',
      }),
    })
    const onSubmit = mock()
    const user = setup(<Form schema={schema} onSubmit={onSubmit} />)

    await user.type(input('Email'), 'taken@example.com')
    await submit(user)

    await waitFor(() => expect(alerts()).toEqual(['Already registered']))
    expect(onSubmit).not.toHaveBeenCalled()

    await user.clear(input('Email'))
    await user.type(input('Email'), 'jane@example.com')
    await submit(user)

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ email: 'jane@example.com' })
    )
  })
})

describe('messages returned by onSubmit', () => {
  const schema = z.object({
    email: z.email(),
    address: z.object({ city: z.string() }),
    id: z.string().optional().meta({ hidden: true }),
  })
  const fill = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.type(input('Email'), 'jane@example.com')
    await user.type(input('City'), 'Krakow')
    await submit(user)
  }

  it('are shown next to their fields, and the first one takes focus', async () => {
    const user = setup(
      <Form
        schema={schema}
        onSubmit={async () => ({
          errors: {
            email: 'Already registered',
            'address.city': 'Unknown city',
          },
        })}
      />
    )

    await fill(user)

    await waitFor(() =>
      expect(alerts()).toEqual(['Already registered', 'Unknown city'])
    )
    expect(input('Email').getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(input('Email'))
  })

  it('go to the group, or to the form when they have no field', async () => {
    const user = setup(
      <Form
        schema={schema}
        onSubmit={() => ({
          errors: {
            '': 'Could not save',
            address: 'We do not deliver there',
            id: 'Unknown record',
          },
        })}
      />
    )

    await fill(user)

    await waitFor(() => expect(alerts()).toHaveLength(2))
    expect(
      within(screen.getByRole('group', { name: 'Address' })).getByRole('alert')
        .textContent
    ).toBe('We do not deliver there')
    expect(alerts()).toContain('Could not save')
  })

  it('go away when the field is changed', async () => {
    const user = setup(
      <Form
        schema={schema}
        onSubmit={() => ({ errors: { email: 'Already registered' } })}
      />
    )

    await fill(user)
    await waitFor(() => expect(alerts()).toEqual(['Already registered']))

    await user.type(input('Email'), 'x')

    await waitFor(() => expect(alerts()).toEqual([]))
  })

  it('anything else that onSubmit returns is ignored', async () => {
    const user = setup(
      <Form schema={schema} onSubmit={() => ({ success: true, id: 7 })} />
    )

    await fill(user)

    await waitFor(() => expect(input('Email').value).toBe('jane@example.com'))
    expect(alerts()).toEqual([])
  })
})

describe('file fields', () => {
  const schema = z.object({
    avatar: z.file().mime(['image/png']).max(1000),
    cv: z.file().optional(),
  })
  const png = new File(['12345'], 'photo.png', { type: 'image/png' })

  it('render a file input that accepts the types of the schema', () => {
    render(<Form schema={schema} onSubmit={() => {}} />)

    expect(input('Avatar').type).toBe('file')
    expect(input('Avatar').accept).toBe('image/png')
  })

  it('submit the chosen file', async () => {
    const onSubmit = mock()
    const user = setup(<Form schema={schema} onSubmit={onSubmit} />)

    await submit(user)
    await waitFor(() => expect(alerts()).toEqual(['Required']))

    await user.upload(input('Avatar'), png)
    await submit(user)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ avatar: png }))
  })

  it('pass the file to your component', async () => {
    const forms = createZodifyForms({
      components: {
        file: ({ field, label }: FileFieldProps) => (
          <button type='button' onClick={() => field.onChange(png)}>
            {label}: {field.value?.name ?? 'none'}
          </button>
        ),
      },
    })
    const user = setup(<forms.Form schema={schema} onSubmit={() => {}} />)

    await user.click(screen.getByRole('button', { name: 'Avatar: none' }))

    expect(
      screen.getByRole('button', { name: 'Avatar: photo.png' })
    ).toBeTruthy()
  })
})

describe('labels of options', () => {
  it('come from the metadata of the schema', () => {
    render(
      <Form
        schema={z.object({
          role: z
            .enum(['admin', 'user'])
            .meta({ optionLabels: { admin: 'Administrator' } }),
        })}
        onSubmit={() => {}}
      />
    )

    expect(
      screen.getAllByRole('option').map(option => option.textContent)
    ).toEqual(['Administrator', 'User'])
  })
})

describe('translation', () => {
  const schema = z.object({
    email: z.email().meta({ description: 'For invoices', placeholder: 'you@' }),
    role: z.enum(['admin', 'user']),
    address: z.object({ city: z.string() }),
    tags: z.array(z.object({ name: z.string() })),
  })
  const polish: Record<string, string> = {
    'label:email': 'Adres e-mail',
    'description:email': 'Do faktur',
    'placeholder:email': 'ty@',
    'label:role': 'Rola',
    'option:role:admin': 'Administrator',
    'label:address': 'Adres',
    'label:address.city': 'Miasto',
    'label:tags': 'Tagi',
    'label:tags.*.name': 'Nazwa',
    'error:email': 'Podaj adres e-mail',
    'error:tags.*.name': 'Podaj nazwę',
  }
  const Language = createContext<Record<string, string>>({})
  const calls: Parameters<Translate>[] = []
  const forms = createZodifyForms({
    useTranslate: () => {
      const texts = useContext(Language)

      return (text, info) => {
        calls.push([text, info])

        const key =
          info.type === 'option'
            ? `option:${info.path}:${String(info.value)}`
            : `${info.type}:${info.path}`

        return texts[key] ?? text
      }
    },
  })

  it('translates labels, descriptions, placeholders, options and messages', async () => {
    const user = setup(
      <Language value={polish}>
        <forms.Form
          schema={schema}
          defaultValues={{ tags: [{}] }}
          onSubmit={() => {}}
        />
      </Language>
    )

    expect(input('Adres e-mail').placeholder).toBe('ty@')
    expect(screen.getByText('Do faktur')).toBeTruthy()
    expect(
      screen.getAllByRole('option').map(option => option.textContent)
    ).toEqual(['Administrator', 'User'])
    expect(screen.getByRole('group', { name: 'Adres' })).toBeTruthy()
    expect(input('Miasto')).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Tagi' })).toBeTruthy()
    expect(input('Nazwa')).toBeTruthy()

    await submit(user)

    await waitFor(() =>
      expect(alerts()).toEqual([
        'Podaj adres e-mail',
        'Required',
        'Podaj nazwę',
      ])
    )
    expect(calls).toContainEqual(['Required', { type: 'error', path: 'email' }])
    expect(calls).toContainEqual([
      'Admin',
      { type: 'option', path: 'role', value: 'admin' },
    ])
  })

  it('follows the language when it changes', async () => {
    function App(): React.ReactNode {
      const [texts, setTexts] = useState<Record<string, string>>({})

      return (
        <Language value={texts}>
          <forms.Form schema={schema} onSubmit={() => {}} />
          <button type='button' onClick={() => setTexts(polish)}>
            Polski
          </button>
        </Language>
      )
    }

    const user = setup(<App />)

    expect(input('Email')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Polski' }))

    expect(await screen.findByLabelText('Adres e-mail')).toBeTruthy()
  })

  it('leaves the texts of a slot alone', () => {
    function Example(): React.ReactNode {
      const form = forms.useForm({ schema })

      return (
        <Language value={polish}>
          <form.Root onSubmit={() => {}}>
            <form.Field name='email' label='Work e-mail' />
          </form.Root>
        </Language>
      )
    }

    render(<Example />)

    expect(input('Work e-mail')).toBeTruthy()
  })
})

describe('form.Array', () => {
  const schema = z.object({
    team: z.string(),
    members: z
      .array(
        z.object({
          name: z.string(),
          role: z.enum(['dev', 'pm']),
          address: z.object({ city: z.string().optional() }),
        })
      )
      .max(2, 'Two at most'),
    tags: z.array(z.string()),
  })

  function Example(props: {
    onSubmit?: (values: z.output<typeof schema>) => void
  }): React.ReactNode {
    const form = useForm({
      schema,
      defaultValues: { members: [{ name: 'Jane' }] },
    })

    return (
      <form.Root onSubmit={props.onSubmit ?? (() => {})}>
        <form.Field name='team' />
        <form.Array name='members' label='People'>
          {row => (
            <div data-testid={`row-${row.index}`}>
              <row.Field name='role' />
              <row.Field name='name' label={`Member ${row.index + 1}`} />
              <row.Field name='address.city' />
              <button type='button' onClick={row.remove}>
                Drop {row.index + 1}
              </button>
            </div>
          )}
        </form.Array>
        <form.Submit />
      </form.Root>
    )
  }

  it('lays out the fields of every row as written', () => {
    render(<Example />)

    const row = screen.getByTestId('row-0')
    const labels = within(row)
      .getAllByRole('textbox')
      .map(control => control.getAttribute('name'))

    expect(screen.getByRole('group', { name: 'People' }).contains(row)).toBe(
      true
    )
    expect(input('Member 1').value).toBe('Jane')
    expect(within(row).getByLabelText('Role')).toBeTruthy()
    expect(labels).toEqual(['members.0.name', 'members.0.address.city'])
  })

  it('adds, removes and submits rows', async () => {
    const onSubmit = mock()
    const user = setup(<Example onSubmit={onSubmit} />)

    await user.type(input('Team'), 'Core')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await user.type(input('Member 2'), 'John')
    await user.click(screen.getByRole('button', { name: 'Drop 1' }))

    expect(input('Member 1').value).toBe('John')

    await submit(user)

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        team: 'Core',
        members: [{ name: 'John', role: 'dev', address: {} }],
        tags: [],
      })
    )
  })

  it('shows the messages of the rows and of the array', async () => {
    const user = setup(<Example />)

    await user.type(input('Team'), 'Core')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await submit(user)

    // Zod reports a list that is too long before it looks at the items.
    await waitFor(() => expect(alerts()).toEqual(['Two at most']))

    await user.click(screen.getByRole('button', { name: 'Drop 3' }))
    await submit(user)

    await waitFor(() => expect(alerts()).toEqual(['Required']))
    expect(input('Member 2').getAttribute('aria-invalid')).toBe('true')
  })

  it('rejects a field that is not a list of objects, with the fix', () => {
    function Wrong(): React.ReactNode {
      const form = useForm({ schema })

      return (
        <form.Root onSubmit={() => {}}>
          {/* @ts-expect-error tags is a list of strings */}
          <form.Array name='tags'>{() => null}</form.Array>
        </form.Root>
      )
    }

    expect(() => render(<Wrong />)).toThrow(
      'form.Array needs an array of objects, but "tags" is an array of string. Render it with <form.Field name="tags" />.'
    )
  })

  it('types the names of arrays and of the fields in a row', () => {
    const arrays: ArrayFieldName<typeof schema>[] = ['members']
    // @ts-expect-error a list of strings has no rows to lay out
    const values: ArrayFieldName<typeof schema> = 'tags'

    function Typed(): React.ReactNode {
      const form = useForm({ schema })

      return (
        <form.Array name='members'>
          {row => (
            <>
              <row.Field name='address.city' />
              {/* @ts-expect-error not a field of a member */}
              <row.Field name='team' />
            </>
          )}
        </form.Array>
      )
    }

    expect([arrays, values, Typed]).toHaveLength(3)
  })
})

describe('found in the review of 0.3', () => {
  it('row.Field of an outer row keeps its row inside a nested form.Array', async () => {
    const schema = z.object({
      orders: z.array(
        z.object({
          name: z.string(),
          items: z.array(z.object({ name: z.string() })),
        })
      ),
    })
    const onSubmit = mock()

    function Example(): React.ReactNode {
      const form = useForm({
        schema,
        defaultValues: {
          orders: [{ name: 'ORDER', items: [{ name: 'ITEM' }] }],
        },
      })

      return (
        <form.Root onSubmit={onSubmit}>
          <form.Array name='orders'>
            {order => (
              <form.Array name={`orders.${order.index}.items`}>
                {item => (
                  <>
                    <order.Field name='name' label='Order name' />
                    <item.Field name='name' label='Item name' />
                  </>
                )}
              </form.Array>
            )}
          </form.Array>
          <form.Submit />
        </form.Root>
      )
    }

    const user = setup(<Example />)

    expect(input('Order name').value).toBe('ORDER')
    expect(input('Order name').name).toBe('orders.0.name')
    expect(input('Item name').value).toBe('ITEM')

    await user.type(input('Order name'), '!')
    await submit(user)

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        orders: [{ name: 'ORDER!', items: [{ name: 'ITEM' }] }],
      })
    )
  })

  it('form.Array for rows that only one variant has renders nothing in the other', async () => {
    const schema = z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('list'),
        items: z.array(z.object({ a: z.string() })),
      }),
      z.object({ kind: z.literal('text'), items: z.string() }),
    ])

    function Example(): React.ReactNode {
      const form = useForm({
        schema,
        defaultValues: { kind: 'list', items: [{}] },
      })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name='kind' />
          <form.Array name='items'>{row => <row.Field name='a' />}</form.Array>
        </form.Root>
      )
    }

    const user = setup(<Example />)

    expect(input('A')).toBeTruthy()

    await user.selectOptions(screen.getByLabelText('Kind'), 'text')

    await waitFor(() => expect(screen.queryByLabelText('A')).toBeNull())
  })

  it('types form.Array names under keys written as numbers', () => {
    const schema = z.object({
      1: z.array(z.object({ a: z.string() })),
      g: z.object({ 2: z.array(z.object({ a: z.string() })) }),
    })
    const names: ArrayFieldName<typeof schema>[] = ['1', 'g.2']

    expect(names).toHaveLength(2)
  })

  it('translates the label and the message of a field that is not on screen', async () => {
    const calls: Parameters<Translate>[] = []
    const forms = createZodifyForms({
      useTranslate: () => (text, info) => {
        calls.push([text, info])

        return info.type === 'label' ? 'Tajny kod' : 'Wymagane'
      },
    })
    const schema = z.object({
      rows: z.array(z.object({ code: z.string() })),
    })

    function Example(): React.ReactNode {
      const form = forms.useForm({ schema, defaultValues: { rows: [{}] } })

      return (
        <form.Root onSubmit={() => {}}>
          <form.FormError />
          <form.Submit />
        </form.Root>
      )
    }

    const user = setup(<Example />)

    await submit(user)

    await waitFor(() => expect(alerts()).toEqual(['Tajny kod: Wymagane']))
    expect(calls).toContainEqual([
      'Code',
      { type: 'label', path: 'rows.*.code' },
    ])
    expect(calls).toContainEqual([
      'Required',
      { type: 'error', path: 'rows.*.code' },
    ])
  })
})
