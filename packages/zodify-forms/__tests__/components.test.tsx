import { describe, expect, it, mock, spyOn } from 'bun:test'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { z } from 'zod'
import {
  type ArrayLayoutProps,
  createZodifyForms,
  type FormErrorLayoutProps,
  inputAttributes,
  type NumberFieldProps,
  type ObjectLayoutProps,
  type StringFieldProps,
  type SubmitLayoutProps,
} from '@/index'

const input = (label: string): HTMLInputElement => screen.getByLabelText(label)

function FancyText({
  field,
  id,
  label,
  error,
  node,
}: StringFieldProps): ReactNode {
  return (
    <div className='fancy'>
      <label htmlFor={id}>{label}</label>
      <input id={id} {...inputAttributes(node)} {...field} data-fancy='yes' />
      {error ? <strong role='alert'>{error}</strong> : null}
    </div>
  )
}

function Textarea({ field, id, label }: StringFieldProps): ReactNode {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} {...field} />
    </div>
  )
}

/** A control that writes numbers, not text. */
function Stepper({ field, id, label }: NumberFieldProps): ReactNode {
  return (
    <div>
      <span id={id}>{label}</span>
      <output aria-labelledby={id}>{field.value}</output>
      <button
        type='button'
        onClick={() => field.onChange(String(Number(field.value || 0) + 1))}
      >
        More
      </button>
    </div>
  )
}

const forms = createZodifyForms({
  components: { string: FancyText, textarea: Textarea, stepper: Stepper },
})

describe('createZodifyForms', () => {
  it('renders a kind with your component', async () => {
    const schema = z.object({ email: z.email() })
    const user = userEvent.setup()

    render(<forms.Form schema={schema} onSubmit={() => {}} />)

    expect(input('Email').dataset.fancy).toBe('yes')
    expect(input('Email').type).toBe('email')

    await user.type(input('Email'), 'nope')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() =>
      expect(screen.getByRole('alert').tagName).toBe('STRONG')
    )
  })

  it('keeps plain HTML for the kinds you leave out', () => {
    const schema = z.object({ agree: z.boolean() })

    render(<forms.Form schema={schema} onSubmit={() => {}} />)

    expect(input('Agree').type).toBe('checkbox')
  })

  it('selects an extra component from the metadata of a field', async () => {
    const schema = z.object({
      bio: z.string().meta({ component: 'textarea' }),
    })
    const onSubmit = mock()
    const user = userEvent.setup()

    render(<forms.Form schema={schema} onSubmit={onSubmit} />)

    expect(input('Bio').tagName).toBe('TEXTAREA')

    await user.type(input('Bio'), 'Hello')
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() =>
      expect(onSubmit.mock.calls[0]?.[0]).toEqual({ bio: 'Hello' })
    )
  })

  it('selects an extra component in a slot', async () => {
    const schema = z.object({ seats: z.number().min(2) })
    const onSubmit = mock()

    function Part(): ReactNode {
      const form = forms.useForm({ schema, defaultValues: { seats: 1 } })

      return (
        <form.Root onSubmit={onSubmit}>
          <form.Field name='seats' component='stepper' />
          <form.Submit />
        </form.Root>
      )
    }

    render(<Part />)
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'More' }))
    await user.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() =>
      expect(onSubmit.mock.calls[0]?.[0]).toEqual({ seats: 2 })
    )
  })

  it('names the registered components when one is unknown', () => {
    const error = spyOn(console, 'error').mockImplementation(() => {})
    const schema = z.object({
      bio: z.string().meta({ component: 'markdown' as never }),
    })

    expect(() =>
      render(<forms.Form schema={schema} onSubmit={() => {}} />)
    ).toThrow(
      'Unknown component "markdown" for field "bio". Registered components: string, number, date, boolean, enum, multiselect, file, textarea, stepper.'
    )

    error.mockRestore()
  })

  it('renders with your layout components', async () => {
    function Section({ label, children }: ObjectLayoutProps): ReactNode {
      return <section aria-label={label}>{children}</section>
    }

    function List({ label, rows, append }: ArrayLayoutProps): ReactNode {
      return (
        <div>
          <ul aria-label={label}>
            {rows.map(row => (
              <li key={row.key}>
                {row.children}
                <button type='button' onClick={row.remove}>
                  Delete row {row.index + 1}
                </button>
              </li>
            ))}
          </ul>
          <button type='button' onClick={append}>
            New row
          </button>
        </div>
      )
    }

    function Save({ children, submitting }: SubmitLayoutProps): ReactNode {
      return (
        <button type='submit' data-busy={submitting}>
          {children} now
        </button>
      )
    }

    function Banner({ message }: FormErrorLayoutProps): ReactNode {
      return <div role='alert'>Error: {message}</div>
    }

    const custom = createZodifyForms({
      layout: { object: Section, array: List, submit: Save, formError: Banner },
    })
    const schema = z
      .object({
        address: z.object({ city: z.string() }),
        tags: z.array(z.object({ name: z.string() })),
      })
      .refine(value => value.tags.length > 1, 'Add two tags')
    const user = userEvent.setup()

    render(<custom.Form schema={schema} onSubmit={() => {}} />)

    expect(screen.getByRole('region', { name: 'Address' })).toBeTruthy()

    await user.type(input('City'), 'Kraków')
    await user.click(screen.getByRole('button', { name: 'New row' }))
    await user.type(input('Name'), 'a')

    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Delete row 1' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Submit now' }))

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe('Error: Add two tags')
    )
  })

  it('says Required for an empty required field, or what you set', async () => {
    const schema = z.object({ name: z.string() })
    const polish = createZodifyForms({
      requiredMessage: 'To pole jest wymagane',
    })
    const user = userEvent.setup()

    const first = render(<forms.Form schema={schema} onSubmit={() => {}} />)

    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe('Required')
    )

    first.unmount()
    render(<polish.Form schema={schema} onSubmit={() => {}} />)

    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe(
        'To pole jest wymagane'
      )
    )
  })

  it('rejects an array of arrays with a clear message', () => {
    const error = spyOn(console, 'error').mockImplementation(() => {})
    const schema = z.object({ grid: z.array(z.array(z.number())) })

    expect(() =>
      render(<forms.Form schema={schema} onSubmit={() => {}} />)
    ).toThrow(
      'Unsupported field "grid": an array of arrays cannot be rendered.'
    )

    error.mockRestore()
  })

  it('lists the registered components', () => {
    expect(Object.keys(forms.components)).toEqual([
      'string',
      'number',
      'date',
      'boolean',
      'enum',
      'multiselect',
      'file',
      'textarea',
      'stepper',
    ])
  })
})
