/**
 * Regression tests for defects found in review. Each test names the
 * behaviour that was wrong.
 */
import { describe, expect, it, mock } from 'bun:test'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { z } from 'zod'
import {
  createZodifyForms,
  Form,
  type StringFieldProps,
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

describe('messages that have no field of their own', () => {
  const range = z.object({
    range: z
      .object({ from: z.number(), to: z.number() })
      .refine(({ from, to }) => from <= to, 'From has to be before to'),
  })

  it('shows the message of a group in the group', async () => {
    const onSubmit = mock()
    const user = setup(<Form schema={range} onSubmit={onSubmit} />)

    await user.type(input('From'), '5')
    await user.type(input('To'), '1')
    await submit(user)

    await waitFor(() => expect(alerts()).toEqual(['From has to be before to']))
    expect(
      screen
        .getByRole('group', { name: 'Range' })
        .contains(screen.getByRole('alert'))
    ).toBe(true)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('drops the message of a group once its fields are right', async () => {
    const user = setup(<Form schema={range} onSubmit={() => {}} />)

    await user.type(input('From'), '5')
    await user.type(input('To'), '1')
    await submit(user)
    await waitFor(() => expect(alerts()).toHaveLength(1))

    await user.type(input('To'), '0')

    await waitFor(() => expect(alerts()).toEqual([]))
  })

  it('keeps the messages of the fields next to the one of the group', async () => {
    const schema = z.object({
      range: z
        .object({ from: z.number(), to: z.number().max(10, 'Too far') })
        .refine(({ from, to }) => from <= to, 'From has to be before to'),
    })
    const user = setup(<Form schema={schema} onSubmit={() => {}} />)

    await user.type(input('From'), '50')
    await user.type(input('To'), '20')
    await submit(user)

    await waitFor(() =>
      expect(alerts().sort()).toEqual(['From has to be before to', 'Too far'])
    )
  })

  it('shows the message of a row in the row', async () => {
    const schema = z.object({
      trips: z.array(
        z
          .object({ from: z.string(), to: z.string() })
          .refine(({ from, to }) => from !== to, 'Go somewhere else')
      ),
    })
    const user = setup(
      <Form
        schema={schema}
        defaultValues={{ trips: [{ from: 'A', to: 'A' }] }}
        onSubmit={() => {}}
      />
    )

    await submit(user)

    await waitFor(() => expect(alerts()).toEqual(['Go somewhere else']))
  })

  it('says which field is invalid when the form does not show it', async () => {
    const schema = z.object({ name: z.string(), email: z.email() })
    const onSubmit = mock()

    function OnlyName() {
      const form = useForm({ schema })

      return (
        <form.Root onSubmit={onSubmit}>
          <form.Field name='name' />
          <form.FormError />
          <form.Submit />
        </form.Root>
      )
    }

    const user = setup(<OnlyName />)

    await user.type(input('Name'), 'Jane')
    await submit(user)

    await waitFor(() => expect(alerts()).toEqual(['Email: Required']))
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

describe('hidden fields', () => {
  const schema = z.object({
    id: z.string().meta({ hidden: true }),
    name: z.string(),
    items: z.array(
      z.object({ id: z.number().meta({ hidden: true }), title: z.string() })
    ),
  })

  it('submits the values they started with', async () => {
    const onSubmit = mock()
    const user = setup(
      <Form
        schema={schema}
        defaultValues={{
          id: 'abc',
          name: 'Jane',
          items: [{ id: 7, title: 'First' }],
        }}
        onSubmit={onSubmit}
      />
    )

    await user.type(input('Title'), '!')
    await submit(user)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({
      id: 'abc',
      name: 'Jane',
      items: [{ id: 7, title: 'First!' }],
    })
  })

  it('names a hidden field that is missing its value', async () => {
    const user = setup(
      <Form
        schema={schema.omit({ items: true })}
        defaultValues={{ name: 'Jane' }}
        onSubmit={() => {}}
      />
    )

    await submit(user)

    await waitFor(() => expect(alerts()).toEqual(['id: Required']))
  })
})

describe('unions', () => {
  it('drops the messages of the variant that was left', async () => {
    const schema = z.object({
      contact: z.discriminatedUnion('by', [
        z.object({ by: z.literal('email'), value: z.email() }),
        z.object({ by: z.literal('phone'), value: z.string() }),
      ]),
    })
    const user = setup(<Form schema={schema} onSubmit={() => {}} />)

    await user.type(input('Value'), 'nope')
    await submit(user)
    await waitFor(() => expect(alerts()).toHaveLength(1))

    await user.selectOptions(input('By'), 'phone')

    await waitFor(() => expect(alerts()).toEqual([]))
    expect(input('Value').value).toBe('')
  })

  it('lets an optional union be left out', async () => {
    const schema = z.object({
      contact: z
        .discriminatedUnion('by', [
          z.object({ by: z.literal('email'), address: z.email() }),
          z.object({ by: z.literal('phone'), number: z.string() }),
        ])
        .optional(),
    })
    const onSubmit = mock()
    const user = setup(<Form schema={schema} onSubmit={onSubmit} />)

    expect(input('By').value).toBe('')
    expect(screen.queryByLabelText('Address')).toBeNull()

    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({})

    await user.selectOptions(input('By'), 'phone')
    await user.type(input('Number'), '123')
    await submit(user)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    expect(onSubmit.mock.calls[1]?.[0]).toEqual({
      contact: { by: 'phone', number: '123' },
    })
  })
})

describe('details', () => {
  it('resets to the starting values from a click handler', async () => {
    const schema = z.object({ name: z.string() })

    function Resettable() {
      const form = useForm({ schema, defaultValues: { name: 'Jane' } })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Fields />
          <button type='button' onClick={form.reset as () => void}>
            Reset
          </button>
        </form.Root>
      )
    }

    const user = setup(<Resettable />)

    await user.type(input('Name'), ' Doe')
    await user.click(screen.getByRole('button', { name: 'Reset' }))

    await waitFor(() => expect(input('Name').value).toBe('Jane'))
  })

  it('gives the options of a checkbox group ids of their own', () => {
    const schema = z.object({
      marks: z
        .array(z.enum(['error', 'description', 'two words']))
        .describe('Pick any'),
    })

    const { container } = render(<Form schema={schema} onSubmit={() => {}} />)
    const ids = [...container.querySelectorAll('[id]')].map(node => node.id)

    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every(id => !/\s/.test(id))).toBe(true)
  })

  it('moves focus to a checkbox group that is invalid', async () => {
    const schema = z.object({
      sizes: z.array(z.enum(['s', 'm'])).min(1, 'Pick one'),
    })
    const user = setup(<Form schema={schema} onSubmit={() => {}} />)

    await submit(user)

    await waitFor(() => expect(alerts()).toEqual(['Pick one']))
    expect(document.activeElement).toBe(input('S'))
  })

  it('rejects a field named root, which holds the message of a group', () => {
    const schema = z.object({ tree: z.object({ root: z.string() }) })

    expect(() => render(<Form schema={schema} onSubmit={() => {}} />)).toThrow(
      'Unsupported field name "tree.root"'
    )
  })
})

describe('renders', () => {
  const schema = z.object({ name: z.string(), city: z.string() })

  const counted = () => {
    const renders: string[] = []

    function Counted(props: StringFieldProps): React.ReactNode {
      renders.push(props.field.name)

      return (
        <div>
          <label>
            {props.label}
            <input {...props.field} />
          </label>
          {props.error ? <span role='alert'>{props.error}</span> : null}
        </div>
      )
    }

    return {
      renders,
      forms: createZodifyForms({ components: { string: Counted } }),
    }
  }

  it('renders nothing while a field is typed in', async () => {
    const { renders, forms } = counted()
    const onSubmit = mock()
    const user = setup(<forms.Form schema={schema} onSubmit={onSubmit} />)

    renders.length = 0
    await user.type(input('Name'), 'Jane')
    await user.type(input('City'), 'Oslo')

    expect(renders).toEqual([])

    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({ name: 'Jane', city: 'Oslo' })
  })

  it('renders a field on every change once its component reads the value', async () => {
    const renders: string[] = []

    function Controlled(props: StringFieldProps): React.ReactNode {
      renders.push(props.field.value)

      return (
        <label>
          {props.label}
          <input
            name={props.field.name}
            value={props.field.value.toUpperCase()}
            onChange={event =>
              props.field.onChange(event.target.value.toLowerCase())
            }
            onBlur={props.field.onBlur}
          />
        </label>
      )
    }

    const forms = createZodifyForms({ components: { string: Controlled } })
    const onSubmit = mock()
    const user = setup(
      <forms.Form
        schema={z.object({ code: z.string() })}
        defaultValues={{ code: 'a' }}
        onSubmit={onSubmit}
      />
    )

    expect(input('Code').value).toBe('A')

    await user.type(input('Code'), 'bc')

    expect(input('Code').value).toBe('ABC')
    expect(renders).toEqual(['a', 'ab', 'abc'])

    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({ code: 'abc' })
  })

  it('writes a value passed to onChange into the input', async () => {
    function Clearable(props: StringFieldProps): React.ReactNode {
      return (
        <div>
          <label>
            {props.label}
            <input {...props.field} />
          </label>
          <button type='button' onClick={() => props.field.onChange('')}>
            Clear
          </button>
        </div>
      )
    }

    const forms = createZodifyForms({ components: { string: Clearable } })
    const onSubmit = mock()
    const user = setup(
      <forms.Form
        schema={z.object({ note: z.string().optional() })}
        defaultValues={{ note: 'old' }}
        onSubmit={onSubmit}
      />
    )

    expect(input('Note').value).toBe('old')

    await user.click(screen.getByRole('button', { name: 'Clear' }))

    expect(input('Note').value).toBe('')

    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({})
  })

  it('shows a message and clears it without rendering other fields', async () => {
    const { renders, forms } = counted()
    const user = setup(<forms.Form schema={schema} onSubmit={() => {}} />)

    await user.type(input('City'), 'Oslo')
    await submit(user)
    await waitFor(() => expect(alerts()).toEqual(['Required']))

    renders.length = 0
    await user.type(input('Name'), 'J')

    await waitFor(() => expect(alerts()).toEqual([]))
    expect(new Set(renders)).toEqual(new Set(['name']))
  })

  it('renders only the field whose message changed, inside a group and a row too', async () => {
    const { renders, forms } = counted()
    const nested = z.object({
      address: z.object({ street: z.string(), town: z.string() }),
      people: z.array(z.object({ first: z.string(), last: z.string() })),
    })
    const user = setup(
      <forms.Form
        schema={nested}
        defaultValues={{ people: [{}] }}
        onSubmit={() => {}}
      />
    )

    await submit(user)
    await waitFor(() => expect(alerts()).toHaveLength(4))

    renders.length = 0
    await user.type(input('Street'), 'M')
    await user.type(input('First'), 'A')

    await waitFor(() => expect(alerts()).toHaveLength(2))
    expect(new Set(renders)).toEqual(
      new Set(['address.street', 'people.0.first'])
    )
  })

  it('leaves the fields alone when the component that owns the form renders', async () => {
    const { renders, forms } = counted()

    function Owner(): React.ReactNode {
      const [count, setCount] = useState(0)
      const form = forms.useForm({ schema })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name='name' />
          <form.Fields except={['name']} />
          <form.FormError />
          <form.Submit />
          <button type='button' onClick={() => setCount(count + 1)}>
            Again {count}
          </button>
        </form.Root>
      )
    }

    const user = setup(<Owner />)

    // Once each: React Hook Form renders the owner a second time when the
    // form is ready, which must not reach the fields.
    expect(renders).toEqual(['name', 'city'])

    await user.click(screen.getByRole('button', { name: 'Again 0' }))
    await screen.findByRole('button', { name: 'Again 1' })

    expect(renders).toEqual(['name', 'city'])
  })

  it('renders a slot again when its props change', async () => {
    const { forms } = counted()

    function Owner(): React.ReactNode {
      const [label, setLabel] = useState('First')
      const form = forms.useForm({ schema })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Field name='name' label={label} />
          <button type='button' onClick={() => setLabel('Second')}>
            Rename
          </button>
        </form.Root>
      )
    }

    const user = setup(<Owner />)

    await user.click(screen.getByRole('button', { name: 'Rename' }))

    expect(await screen.findByLabelText('Second')).toBeTruthy()
  })
})
