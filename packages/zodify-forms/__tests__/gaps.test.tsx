/**
 * Gaps that the first review left open. Each test names the behaviour that
 * was wrong.
 */
import { describe, expect, it, mock, spyOn } from 'bun:test'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { z } from 'zod'
import {
  createZodifyForms,
  type FieldName,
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

describe('HTML rendered on the server', () => {
  const schema = z.object({
    email: z.email(),
    age: z.number().optional(),
    born: z.iso.date().optional(),
    role: z.enum(['admin', 'user']),
    agree: z.boolean(),
  })
  const values = {
    email: 'jane@example.com',
    age: 30,
    born: '1990-05-17',
    role: 'user' as const,
    agree: true,
  }

  it('has the values of text, number and date inputs', () => {
    const html = renderToString(
      <Form schema={schema} defaultValues={values} onSubmit={() => {}} />
    )

    expect(html).toContain('value="jane@example.com"')
    expect(html).toContain('value="30"')
    expect(html).toContain('value="1990-05-17"')
  })

  it('is taken over in the browser without a mismatch', async () => {
    const errors = spyOn(console, 'error')
    const form = (
      <Form schema={schema} defaultValues={values} onSubmit={() => {}} />
    )
    const container = document.createElement('div')

    document.body.append(container)
    container.innerHTML = renderToString(form)

    const root = await act(() => hydrateRoot(container, form))

    expect(input('Email').value).toBe('jane@example.com')
    expect(input('Age').value).toBe('30')
    expect(errors).not.toHaveBeenCalled()

    await act(() => root.unmount())
    container.remove()
    errors.mockRestore()
  })

  it('still renders nothing while a field is typed in', async () => {
    const renders: string[] = []
    const forms = createZodifyForms({
      components: {
        string: (props: StringFieldProps) => {
          renders.push(props.field.name)

          return <input aria-label={props.label} {...props.field} />
        },
      },
    })
    const onSubmit = mock()
    const user = setup(
      <forms.Form
        schema={z.object({ name: z.string() })}
        defaultValues={{ name: 'Jane' }}
        onSubmit={onSubmit}
      />
    )

    expect(input('Name').value).toBe('Jane')

    renders.length = 0
    await user.type(input('Name'), ' Doe')
    expect(renders).toEqual([])

    await submit(user)

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ name: 'Jane Doe' })
    )
  })

  it('a component that reads the value gets no default value next to it', async () => {
    const errors = spyOn(console, 'error')
    const forms = createZodifyForms({
      components: {
        string: ({ field, label }: StringFieldProps) => {
          const { value } = field

          return <input aria-label={label} {...field} value={value} />
        },
      },
    })
    const user = setup(
      <forms.Form
        schema={z.object({ name: z.string() })}
        defaultValues={{ name: 'Jane' }}
        onSubmit={() => {}}
      />
    )

    await user.type(input('Name'), '!')

    expect(input('Name').value).toBe('Jane!')
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })

  it('reset puts the first values back in the inputs', async () => {
    function Example(): React.ReactNode {
      const form = useForm({
        schema: z.object({ name: z.string() }),
        defaultValues: { name: 'Jane' },
      })

      return (
        <form.Root onSubmit={() => {}}>
          <form.Fields />
          <button type='button' onClick={() => form.reset()}>
            Reset
          </button>
          <button type='button' onClick={() => form.reset({ name: 'Ann' })}>
            Other
          </button>
        </form.Root>
      )
    }

    const user = setup(<Example />)

    await user.type(input('Name'), ' Doe')
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(input('Name').value).toBe('Jane')

    await user.click(screen.getByRole('button', { name: 'Other' }))
    expect(input('Name').value).toBe('Ann')
  })
})

describe('focus on the first invalid field', () => {
  it('reaches an item of a list of values', async () => {
    const user = setup(
      <Form
        schema={z.object({ tags: z.array(z.string().min(2)) })}
        defaultValues={{ tags: ['ok', 'x', 'y'] }}
        onSubmit={() => {}}
      />
    )

    await submit(user)

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2))
    expect(document.activeElement).toBe(input('Tags 2'))
  })
})

describe('rows of an array', () => {
  it('are groups with a name, so Remove says what it removes', () => {
    render(
      <Form
        schema={z.object({
          members: z.array(z.object({ name: z.string() })),
        })}
        defaultValues={{ members: [{ name: 'Jane' }, { name: 'John' }] }}
        onSubmit={() => {}}
      />
    )

    const second = screen.getByRole('group', { name: 'Members 2' })

    expect(within(second).getByLabelText<HTMLInputElement>('Name').value).toBe(
      'John'
    )
    expect(within(second).getByRole('button', { name: 'Remove' })).toBeTruthy()
  })
})

describe('typed field names', () => {
  it('accept keys written as numbers', () => {
    const schema = z.object({
      1: z.string(),
      nested: z.object({ 2: z.string() }),
    })
    const names: FieldName<typeof schema>[] = ['1', 'nested', 'nested.2']
    // @ts-expect-error not a field of the schema
    const wrong: FieldName<typeof schema> = '3'

    expect([...names, wrong]).toHaveLength(4)
  })
})

describe('switching the variant of a union', () => {
  const schema = z
    .object({ email: z.email() })
    .and(
      z.discriminatedUnion('type', [
        z.object({ type: z.literal('person'), nick: z.string().optional() }),
        z.object({ type: z.literal('company'), taxId: z.string() }),
      ])
    )

  it('keeps the values of fields that both variants have', async () => {
    const onSubmit = mock()
    const user = setup(<Form schema={schema} onSubmit={onSubmit} />)

    await user.type(input('Email'), 'jane@example.com')
    await user.type(input('Nick'), 'jj')
    await user.selectOptions(screen.getByLabelText('Type'), 'company')

    expect(input('Email').value).toBe('jane@example.com')

    expect(screen.queryByLabelText('Nick')).toBeNull()

    await user.type(input('Tax id'), '123')
    await submit(user)

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        email: 'jane@example.com',
        type: 'company',
        taxId: '123',
      })
    )
  })
})
