import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import * as zm from 'zod/mini'
import { formValues } from '@/form/formValues'
import { parseFormData, parseFormValues } from '@/form/parseForm'

const signup = z.object({
  email: z.email(),
  age: z.number().int().min(18).optional(),
  newsletter: z.boolean().default(true),
  account: z.discriminatedUnion('type', [
    z.object({ type: z.literal('personal') }),
    z.object({ type: z.literal('company'), taxId: z.string().min(1) }),
  ]),
  tags: z.array(z.object({ name: z.string().min(1) })).max(3),
})

/** Parses the state of a single field of the given schema. */
const parseField = (schema: z.ZodType, state: unknown) =>
  parseFormValues(z.object({ field: schema }), { field: state })

/** The parsed value of a single field, which has to be valid. */
const parsedValue = (schema: z.ZodType, state: unknown): unknown => {
  const result = parseField(schema, state)

  if (!result.success) throw new Error(JSON.stringify(result.errors))

  return result.data.field
}

const formData = (entries: Array<[string, string]>): FormData => {
  const data = new FormData()

  for (const [name, value] of entries) data.append(name, value)

  return data
}

describe('parseFormValues', () => {
  it('returns the output of the schema for valid state', () => {
    const result = parseFormValues(signup, {
      email: 'jane@example.com',
      age: '30',
      newsletter: false,
      account: { type: 'company', taxId: 'PL123' },
      tags: [{ name: 'a' }],
    })

    expect(result).toEqual({
      success: true,
      data: {
        email: 'jane@example.com',
        age: 30,
        newsletter: false,
        account: { type: 'company', taxId: 'PL123' },
        tags: [{ name: 'a' }],
      },
    })
  })

  it('returns the first message of every invalid field by path', () => {
    const result = parseFormValues(signup, {
      email: 'nope',
      age: '12',
      newsletter: true,
      account: { type: 'company', taxId: '' },
      tags: [{ name: 'ok' }, { name: '' }],
    })

    if (result.success) throw new Error('expected a failure')

    expect(result.errors).toEqual({
      email: 'Invalid email address',
      age: 'Too small: expected number to be >=18',
      'account.taxId': 'Required',
      'tags.1.name': 'Required',
    })
    expect(result.issues).toHaveLength(4)
  })

  it('accepts the untouched starting state of an optional form', () => {
    const schema = z.object({
      note: z.string().optional(),
      count: z.number().optional(),
      agree: z.boolean(),
      size: z.enum(['s', 'm']).optional(),
    })

    expect(parseFormValues(schema, formValues(schema))).toEqual({
      success: true,
      data: { agree: false },
    })
  })

  it('treats an empty input as no value', () => {
    expect(parsedValue(z.string().optional(), '')).toBeUndefined()
    expect(parsedValue(z.number().optional(), '')).toBeUndefined()
    expect(parsedValue(z.string().nullable(), '')).toBeNull()
    expect(parseField(z.string(), '').success).toBe(false)
  })

  it('says Required for a required field that was left empty', () => {
    const schema = z.object({
      name: z.string(),
      count: z.number(),
      size: z.enum(['s', 'm']).optional().nonoptional(),
      born: z.date(),
    })
    const result = parseFormValues(schema, {
      name: '',
      count: '',
      size: undefined,
      born: '',
    })

    expect(result).toMatchObject({
      success: false,
      errors: {
        name: 'Required',
        count: 'Required',
        size: 'Required',
        born: 'Required',
      },
    })
  })

  it('uses your message for required fields', () => {
    const schema = z.object({ name: z.string() })

    expect(
      parseFormValues(schema, { name: '' }, { requiredMessage: 'Wymagane' })
    ).toMatchObject({ errors: { name: 'Wymagane' } })
    expect(
      parseFormData(schema, new FormData(), { requiredMessage: 'Wymagane' })
    ).toMatchObject({ errors: { name: 'Wymagane' } })
  })

  it('prefers a message set on the schema', () => {
    const schema = z.object({
      name: z.string({ error: 'Tell us your name' }),
    })

    expect(parseFormValues(schema, { name: '' })).toMatchObject({
      errors: { name: 'Tell us your name' },
    })
  })

  it('keeps the message of Zod for values of the wrong type', () => {
    expect(parseField(z.string(), 5)).toMatchObject({
      errors: { field: 'Invalid input: expected string, received number' },
    })
  })

  it('applies defaults to empty fields', () => {
    expect(parsedValue(z.string().default('a'), '')).toBe('a')
  })

  it('parses numbers', () => {
    expect(parsedValue(z.number(), '1.5')).toBe(1.5)
    expect(parsedValue(z.number(), '-2')).toBe(-2)
    expect(parseField(z.number(), 'abc')).toMatchObject({
      success: false,
      errors: { field: 'Invalid input: expected number, received NaN' },
    })
  })

  it('parses dates', () => {
    expect(parsedValue(z.iso.date(), '2026-01-02')).toBe('2026-01-02')
    expect(parsedValue(z.date(), '2026-01-02')).toEqual(new Date('2026-01-02'))
    expect(parsedValue(z.iso.datetime(), '2026-01-02T03:04')).toBe(
      new Date('2026-01-02T03:04').toISOString()
    )
    expect(parseField(z.iso.datetime(), 'soon').success).toBe(false)
    expect(parseField(z.date(), 'soon').success).toBe(false)
  })

  it('accepts values a custom control wrote without text', () => {
    const date = new Date('2026-01-02')

    expect(parsedValue(z.number(), 5)).toBe(5)
    expect(parsedValue(z.number(), 0)).toBe(0)
    expect(parsedValue(z.date(), date)).toBe(date)
    expect(parsedValue(z.string().optional(), undefined)).toBeUndefined()
    expect(parsedValue(z.number().nullable(), null)).toBeNull()
    expect(parseField(z.string(), 5)).toMatchObject({
      success: false,
      errors: { field: 'Invalid input: expected string, received number' },
    })
  })

  it('keeps only the fields of the selected variant', () => {
    const result = parseFormValues(signup, {
      email: 'jane@example.com',
      age: '',
      newsletter: true,
      account: { type: 'personal', taxId: 'stale' },
      tags: [],
    })

    expect(result).toMatchObject({
      success: true,
      data: { account: { type: 'personal' } },
    })
  })

  it('turns an untouched optional object into no value', () => {
    const schema = z.object({
      name: z.string(),
      address: z.object({ city: z.string(), primary: z.boolean() }).optional(),
    })
    const state = { ...formValues(schema), name: 'Jane' }

    expect(parseFormValues(schema, state)).toEqual({
      success: true,
      data: { name: 'Jane' },
    })
    expect(
      parseFormValues(schema, {
        name: 'Jane',
        address: { city: 'Kraków', primary: false },
      })
    ).toMatchObject({ data: { address: { city: 'Kraków', primary: false } } })
  })

  it('round-trips values through the state of a form', () => {
    const values: z.output<typeof signup> = {
      email: 'jane@example.com',
      age: 30,
      newsletter: false,
      account: { type: 'company', taxId: 'PL123' },
      tags: [{ name: 'a' }, { name: 'b' }],
    }

    expect(parseFormValues(signup, formValues(signup, values))).toEqual({
      success: true,
      data: values,
    })
  })

  it('reports form-level issues under the empty path', () => {
    const schema = z
      .object({ password: z.string(), repeat: z.string() })
      .refine(value => value.password === value.repeat, 'Passwords differ')

    expect(
      parseFormValues(schema, { password: 'a', repeat: 'b' })
    ).toMatchObject({ success: false, errors: { '': 'Passwords differ' } })
  })

  it('supports zod/mini schemas', () => {
    const schema = zm.object({ count: zm.number() })

    expect(parseFormValues(schema, { count: '2' })).toEqual({
      success: true,
      data: { count: 2 },
    })
  })

  it('types the data as the output of the schema', () => {
    const schema = z.object({ count: z.number().transform(String) })
    const result = parseFormValues(schema, { count: '2' })

    if (!result.success) throw new Error('expected success')

    const count: string = result.data.count
    // @ts-expect-error the output of the transform is a string
    const wrong: number = result.data.count

    expect(count).toBe('2')
    expect(wrong).toBeDefined()
  })
})

describe('parseFormData', () => {
  it('reads fields by their dot path', () => {
    const result = parseFormData(
      signup,
      formData([
        ['email', 'jane@example.com'],
        ['age', '30'],
        ['newsletter', 'on'],
        ['account.type', 'company'],
        ['account.taxId', 'PL123'],
        ['tags.0.name', 'a'],
        ['tags.1.name', 'b'],
      ])
    )

    expect(result).toEqual({
      success: true,
      data: {
        email: 'jane@example.com',
        age: 30,
        newsletter: true,
        account: { type: 'company', taxId: 'PL123' },
        tags: [{ name: 'a' }, { name: 'b' }],
      },
    })
  })

  it('reads an unchecked checkbox as false', () => {
    const result = parseFormData(
      signup,
      formData([
        ['email', 'jane@example.com'],
        ['account.type', 'personal'],
      ])
    )

    expect(result).toMatchObject({
      success: true,
      data: { newsletter: false, tags: [] },
    })
  })

  it('reports invalid fields by path', () => {
    const result = parseFormData(
      signup,
      formData([
        ['email', 'nope'],
        ['account.type', 'company'],
        ['tags.0.name', ''],
      ])
    )

    if (result.success) throw new Error('expected a failure')

    expect(Object.keys(result.errors).sort()).toEqual([
      'account.taxId',
      'email',
      'tags.0.name',
    ])
  })

  it('maps option text back to numbers and booleans', () => {
    enum Level {
      Low = 1,
      High = 2,
    }

    const schema = z.object({
      level: z.enum(Level),
      billing: z.discriminatedUnion('isCompany', [
        z.object({ isCompany: z.literal(true), taxId: z.string() }),
        z.object({ isCompany: z.literal(false) }),
      ]),
    })

    expect(
      parseFormData(
        schema,
        formData([
          ['level', '2'],
          ['billing.isCompany', 'true'],
          ['billing.taxId', 'PL123'],
        ])
      )
    ).toEqual({
      success: true,
      data: { level: 2, billing: { isCompany: true, taxId: 'PL123' } },
    })
  })

  it('reports text that is not an option', () => {
    const schema = z.object({ size: z.enum(['s', 'm']) })

    expect(parseFormData(schema, formData([['size', 'xl']]))).toMatchObject({
      success: false,
      errors: { size: 'Invalid option: expected one of "s"|"m"' },
    })
  })

  it('reads repeated names as an array', () => {
    const schema = z.object({
      sizes: z.array(z.enum(['s', 'm', 'l'])),
      scores: z.array(z.number()),
    })

    expect(
      parseFormData(
        schema,
        formData([
          ['sizes', 's'],
          ['sizes', 'l'],
          ['scores', '1'],
          ['scores', '2.5'],
        ])
      )
    ).toEqual({ success: true, data: { sizes: ['s', 'l'], scores: [1, 2.5] } })
  })

  it('orders indexed rows by index and closes gaps', () => {
    const schema = z.object({ tags: z.array(z.object({ name: z.string() })) })

    expect(
      parseFormData(
        schema,
        formData([
          ['tags.10.name', 'third'],
          ['tags.2.name', 'second'],
          ['tags.0.name', 'first'],
        ])
      )
    ).toEqual({
      success: true,
      data: {
        tags: [{ name: 'first' }, { name: 'second' }, { name: 'third' }],
      },
    })
  })

  it('reads indexed rows of plain values', () => {
    const schema = z.object({ names: z.array(z.string()) })

    expect(
      parseFormData(
        schema,
        formData([
          ['names.0', 'a'],
          ['names.1', 'b'],
        ])
      )
    ).toEqual({ success: true, data: { names: ['a', 'b'] } })
  })

  it('ignores names that are not in the schema', () => {
    const schema = z.object({ name: z.string() })

    expect(
      parseFormData(
        schema,
        formData([
          ['name', 'Jane'],
          ['csrf', 'token'],
        ])
      )
    ).toEqual({ success: true, data: { name: 'Jane' } })
  })

  it('accepts URLSearchParams', () => {
    const schema = z.object({
      query: z.string().optional(),
      page: z.number().default(1),
    })

    expect(
      parseFormData(schema, new URLSearchParams('query=zod&page=2'))
    ).toEqual({ success: true, data: { query: 'zod', page: 2 } })
    expect(parseFormData(schema, new URLSearchParams(''))).toEqual({
      success: true,
      data: { page: 1 },
    })
  })

  it('treats a file as no text', () => {
    const schema = z.object({ name: z.string().optional() })
    const data = new FormData()

    data.append('name', new File(['x'], 'x.txt'))

    expect(parseFormData(schema, data)).toEqual({ success: true, data: {} })
  })

  it('accepts a discriminated union as the root', () => {
    const schema = z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('a'), count: z.number() }),
      z.object({ kind: z.literal('b') }),
    ])

    expect(
      parseFormData(
        schema,
        formData([
          ['kind', 'a'],
          ['count', '3'],
        ])
      )
    ).toEqual({ success: true, data: { kind: 'a', count: 3 } })
  })
})
