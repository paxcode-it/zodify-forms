/**
 * Regression tests for defects found in review. Each block names the
 * behaviour that was wrong.
 */
import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { describeSchema } from '@/describe/describeSchema'
import { formValues } from '@/form/formValues'
import { parseFormData, parseFormValues } from '@/form/parseForm'

const formData = (entries: Array<[string, string]>): FormData => {
  const data = new FormData()

  for (const [name, value] of entries) data.append(name, value)

  return data
}

describe('hidden fields keep their value', () => {
  const schema = z.object({
    id: z.string().meta({ hidden: true }),
    createdAt: z.date().optional().meta({ hidden: true }),
    name: z.string(),
    owner: z.object({
      userId: z.number().meta({ hidden: true }),
      nick: z.string(),
    }),
  })
  const createdAt = new Date('2026-01-02T15:30:00Z')
  const record = {
    id: 'abc',
    createdAt,
    name: 'Jane',
    owner: { userId: 7, nick: 'jj' },
  }

  it('carries them through the form state', () => {
    expect(formValues(schema, record)).toEqual({
      id: 'abc',
      createdAt,
      name: 'Jane',
      owner: { userId: 7, nick: 'jj' },
    })
  })

  it('returns them unchanged in the parsed data', () => {
    expect(parseFormValues(schema, formValues(schema, record))).toEqual({
      success: true,
      data: record,
    })
  })

  it('still reports a required hidden field that has no value', () => {
    expect(parseFormValues(schema, formValues(schema))).toMatchObject({
      success: false,
      errors: { id: 'Required' },
    })
  })

  it('reads them from hidden inputs of a posted form', () => {
    expect(
      parseFormData(
        schema,
        formData([
          ['id', 'abc'],
          ['name', 'Jane'],
          ['owner.userId', '7'],
          ['owner.nick', 'jj'],
        ])
      )
    ).toMatchObject({
      success: false,
      // A hidden field is posted as text, so only text fields can be read.
      errors: { 'owner.userId': expect.any(String) },
    })
    expect(
      parseFormData(
        z.object({ id: z.string().meta({ hidden: true }), name: z.string() }),
        formData([
          ['id', 'abc'],
          ['name', 'Jane'],
        ])
      )
    ).toEqual({ success: true, data: { id: 'abc', name: 'Jane' } })
  })

  it('does not carry the fields of another variant', () => {
    const union = z.discriminatedUnion('type', [
      z.object({
        type: z.literal('a'),
        token: z.string().meta({ hidden: true }),
      }),
      z.object({ type: z.literal('b'), other: z.string() }),
    ])

    expect(formValues(union, { type: 'b', token: 't', other: 'o' })).toEqual({
      type: 'b',
      other: 'o',
    })
    expect(formValues(union, { type: 'a', token: 't' })).toEqual({
      type: 'a',
      token: 't',
    })
  })
})

describe('an optional group that was not touched is left out', () => {
  it('when it holds a required enum, a default or a checked default', () => {
    const schema = z.object({
      name: z.string(),
      billing: z
        .object({
          country: z.enum(['PL', 'US']),
          currency: z.string().default('PLN'),
          invoice: z.boolean().default(true),
          street: z.string(),
        })
        .optional(),
    })
    const state = { ...formValues(schema), name: 'Jane' }

    expect(parseFormValues(schema, state)).toEqual({
      success: true,
      data: { name: 'Jane' },
    })
  })

  it('but is validated once something in it changed', () => {
    const schema = z.object({
      billing: z
        .object({ country: z.enum(['PL', 'US']), street: z.string() })
        .optional(),
    })

    expect(
      parseFormValues(schema, { billing: { country: 'US', street: '' } })
    ).toMatchObject({
      success: false,
      errors: { 'billing.street': 'Required' },
    })
  })

  it('keeps an existing value that equals nothing special', () => {
    const schema = z.object({
      billing: z.object({ street: z.string() }).optional(),
    })

    expect(
      parseFormValues(
        schema,
        formValues(schema, { billing: { street: 'Main' } })
      )
    ).toEqual({ success: true, data: { billing: { street: 'Main' } } })
  })
})

describe('an optional discriminated union can be left out', () => {
  const schema = z.object({
    contact: z
      .discriminatedUnion('by', [
        z.object({ by: z.literal('email'), address: z.email() }),
        z.object({ by: z.literal('phone'), number: z.string() }),
      ])
      .optional(),
  })

  it('offers no choice as the starting state', () => {
    const contact = describeSchema(schema).fields[0]

    if (contact?.kind !== 'union') throw new Error('expected a union')

    expect(contact.discriminator.required).toBe(false)
    expect(formValues(schema)).toEqual({ contact: { by: undefined } })
  })

  it('parses no choice as no value', () => {
    expect(parseFormValues(schema, formValues(schema))).toEqual({
      success: true,
      data: {},
    })
    expect(parseFormData(schema, new FormData())).toEqual({
      success: true,
      data: {},
    })
  })

  it('still validates a chosen variant', () => {
    expect(
      parseFormValues(schema, { contact: { by: 'email', address: '' } })
    ).toMatchObject({ errors: { 'contact.address': 'Required' } })
  })

  it('keeps a required union on its first variant', () => {
    const required = z.object({ contact: schema.shape.contact.unwrap() })

    expect(formValues(required)).toEqual({
      contact: { by: 'email', address: '' },
    })
  })
})

describe('posted checkboxes', () => {
  const company = z.object({
    company: z.discriminatedUnion('isCompany', [
      z.object({ isCompany: z.literal(false) }),
      z.object({ isCompany: z.literal(true), taxId: z.string() }),
    ]),
  })

  it('reads a yes/no union from a checkbox', () => {
    expect(
      parseFormData(
        company,
        formData([
          ['company.isCompany', 'on'],
          ['company.taxId', 'PL1'],
        ])
      )
    ).toEqual({
      success: true,
      data: { company: { isCompany: true, taxId: 'PL1' } },
    })
    expect(parseFormData(company, new FormData())).toEqual({
      success: true,
      data: { company: { isCompany: false } },
    })
  })

  it('lets a hidden "false" input before a checkbox mark it unchecked', () => {
    const schema = z.object({
      todos: z.array(z.object({ done: z.boolean() })),
      flags: z.array(z.boolean()),
    })

    expect(
      parseFormData(
        schema,
        formData([
          ['todos.0.done', 'false'],
          ['todos.1.done', 'false'],
          ['todos.1.done', 'on'],
          ['flags.0', 'false'],
          ['flags.1', 'false'],
          ['flags.1', 'on'],
        ])
      )
    ).toEqual({
      success: true,
      data: {
        todos: [{ done: false }, { done: true }],
        flags: [false, true],
      },
    })
  })
})

describe('dates', () => {
  it('does not throw for an invalid Date', () => {
    const schema = z.object({ born: z.date().optional() })

    expect(formValues(schema, { born: new Date('x') })).toEqual({ born: '' })
  })

  it('keeps the seconds of a date-time', () => {
    const schema = z.object({ at: z.iso.datetime() })
    const state = formValues(schema, { at: '2026-01-02T03:04:05Z' })

    expect(state.at).toMatch(/^2026-01-0[12]T\d\d:\d\d:05$/)
    expect(parseFormValues(schema, state)).toEqual({
      success: true,
      data: { at: '2026-01-02T03:04:05.000Z' },
    })
  })

  it('leaves a complete ISO date-time as it was written', () => {
    const schema = z.object({ at: z.iso.datetime({ precision: 0 }) })

    expect(parseFormValues(schema, { at: '2026-01-02T03:04:05Z' })).toEqual({
      success: true,
      data: { at: '2026-01-02T03:04:05Z' },
    })
  })
})

describe('ISO date-time options', () => {
  it('reports the precision and whether the text is local', () => {
    const schema = z.object({
      plain: z.iso.datetime(),
      seconds: z.iso.datetime({ precision: 0 }),
      local: z.iso.datetime({ local: true }),
    })

    expect(describeSchema(schema).fields).toMatchObject([
      { kind: 'date', format: 'iso-datetime' },
      { kind: 'date', format: 'iso-datetime', precision: 0 },
      { kind: 'date', format: 'iso-datetime', local: true },
    ])
    expect(describeSchema(schema).fields[0]).not.toHaveProperty('precision')
    expect(describeSchema(schema).fields[0]).not.toHaveProperty('local')
  })

  it('writes the digits the schema asks for', () => {
    const schema = z.object({
      minutes: z.iso.datetime({ precision: -1 }),
      seconds: z.iso.datetime({ precision: 0 }),
      millis: z.iso.datetime({ precision: 3 }),
    })
    const result = parseFormValues(schema, {
      minutes: '2026-01-02T03:04',
      seconds: '2026-01-02T03:04',
      millis: '2026-01-02T03:04',
    })

    if (!result.success) throw new Error(JSON.stringify(result.errors))

    expect(result.data.minutes).toMatch(/^2026-01-0[123]T\d\d:\d\dZ$/)
    expect(result.data.seconds).toMatch(/^2026-01-0[123]T\d\d:\d\d:00Z$/)
    expect(result.data.millis).toMatch(/^2026-01-0[123]T\d\d:\d\d:00\.000Z$/)
  })

  it('leaves a local date-time without a zone', () => {
    const schema = z.object({
      at: z.iso.datetime({ local: true }),
      exact: z.iso.datetime({ local: true, precision: 0 }),
    })

    expect(
      formValues(schema, {
        at: '2026-01-02T03:04',
        exact: '2026-01-02T03:04:00',
      })
    ).toEqual({ at: '2026-01-02T03:04', exact: '2026-01-02T03:04:00' })
    expect(
      parseFormValues(schema, {
        at: '2026-01-02T03:04',
        exact: '2026-01-02T03:04',
      })
    ).toEqual({
      success: true,
      data: { at: '2026-01-02T03:04', exact: '2026-01-02T03:04:00' },
    })
  })
})

describe('the form as a whole', () => {
  it('is validated even when the schema is optional', () => {
    const schema = z.object({ name: z.string().optional() }).optional()

    expect(parseFormValues(schema, { name: '' })).toEqual({
      success: true,
      data: {},
    })
  })

  it('reads an empty checkbox value as unchecked', () => {
    const schema = z.object({ agree: z.boolean() })

    expect(parseFormData(schema, new URLSearchParams('agree='))).toEqual({
      success: true,
      data: { agree: false },
    })
  })
})

describe('null is not replaced by the default', () => {
  it('shows an empty input and submits null', () => {
    const schema = z.object({ nick: z.string().nullable().default('anon') })
    const state = formValues(schema, { nick: null })

    expect(state).toEqual({ nick: '' })
    expect(parseFormValues(schema, state)).toEqual({
      success: true,
      data: { nick: null },
    })
  })
})

describe('boolean literals', () => {
  it('describes z.literal(true) as a checkbox that has to be checked', () => {
    const schema = z.object({ agree: z.literal(true) })

    expect(describeSchema(schema).fields[0]).toMatchObject({
      kind: 'boolean',
      key: 'agree',
      required: true,
    })
    expect(parseFormValues(schema, { agree: true })).toEqual({
      success: true,
      data: { agree: true },
    })
    expect(parseFormValues(schema, { agree: false }).success).toBe(false)
  })

  it('explains which literals cannot be options', () => {
    expect(() =>
      describeSchema(z.object({ mixed: z.literal(['a', true]) }))
    ).toThrow(
      'Unsupported literal at "mixed": its values have to be all strings and numbers, or all booleans.'
    )
  })
})

describe('text for options and numbers', () => {
  it('accepts the text of an option in the form state', () => {
    enum Level {
      Low = 1,
      High = 2,
    }

    const schema = z.object({
      level: z.enum(Level),
      size: z.enum(['s', 'm']).optional(),
    })

    expect(parseFormValues(schema, { level: '2', size: '' })).toEqual({
      success: true,
      data: { level: 2 },
    })
  })

  it('reads the text of a discriminator in the form state', () => {
    const schema = z.discriminatedUnion('isCompany', [
      z.object({ isCompany: z.literal(false) }),
      z.object({ isCompany: z.literal(true), taxId: z.string() }),
    ])

    expect(
      parseFormValues(schema, { isCompany: 'true', taxId: 'PL1' })
    ).toEqual({ success: true, data: { isCompany: true, taxId: 'PL1' } })
  })

  it('treats a number field with only spaces as empty', () => {
    const schema = z.object({ count: z.number().optional() })

    expect(parseFormValues(schema, { count: '  ' })).toEqual({
      success: true,
      data: {},
    })
  })
})
