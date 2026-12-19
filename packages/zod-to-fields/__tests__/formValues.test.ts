import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { describeSchema } from '@/describe/describeSchema'
import { formValues } from '@/form/formValues'

const signup = z.object({
  email: z.email(),
  age: z.number().int().optional(),
  newsletter: z.boolean().default(true),
  account: z.discriminatedUnion('type', [
    z.object({ type: z.literal('personal') }),
    z.object({ type: z.literal('company'), taxId: z.string() }),
  ]),
  tags: z.array(z.object({ name: z.string() })),
})

/** State of a single field of the given schema. */
const state = (schema: z.ZodType, ...value: [unknown?]): unknown =>
  formValues(
    z.object({ field: schema }),
    value.length ? { field: value[0] } : {}
  ).field

describe('formValues without values', () => {
  it('builds the starting state of a form', () => {
    expect(formValues(signup)).toEqual({
      email: '',
      age: '',
      newsletter: true,
      account: { type: 'personal' },
      tags: [],
    })
  })

  it('starts inputs with the text of the default value', () => {
    expect(state(z.string().default('a'))).toBe('a')
    expect(state(z.number().default(3))).toBe('3')
    expect(state(z.date().default(new Date('2026-01-02')))).toBe('2026-01-02')
    expect(state(z.iso.date().default('2026-01-02'))).toBe('2026-01-02')
  })

  it('starts booleans unchecked', () => {
    expect(state(z.boolean())).toBe(false)
    expect(state(z.boolean().optional())).toBe(false)
  })

  it('starts a required enum on its first option', () => {
    expect(state(z.enum(['a', 'b']))).toBe('a')
    expect(state(z.enum(['a', 'b']).default('b'))).toBe('b')
    expect(state(z.enum(['a', 'b']).optional())).toBeUndefined()
  })

  it('uses the default of an object or an array', () => {
    expect(state(z.object({ a: z.string() }).default({ a: 'x' }))).toEqual({
      a: 'x',
    })
    expect(state(z.array(z.string()).default(['x', 'y']))).toEqual(['x', 'y'])
  })

  it('starts a yes/no union on no', () => {
    const schema = z.discriminatedUnion('isCompany', [
      z.object({ isCompany: z.literal(true), taxId: z.string() }),
      z.object({ isCompany: z.literal(false) }),
    ])

    expect(formValues(schema)).toEqual({ isCompany: false })
    expect(formValues(schema, { isCompany: true })).toEqual({
      isCompany: true,
      taxId: '',
    })
  })

  it('accepts a discriminated union as the root', () => {
    const schema = z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('a'), count: z.number() }),
      z.object({ kind: z.literal('b') }),
    ])

    expect(formValues(schema)).toEqual({ kind: 'a', count: '' })
  })
})

describe('formValues with values', () => {
  it('turns existing values into the state of a form', () => {
    const values: z.input<typeof signup> = {
      email: 'jane@example.com',
      age: 30,
      newsletter: false,
      account: { type: 'company', taxId: 'PL123' },
      tags: [{ name: 'a' }, { name: 'b' }],
    }

    expect(formValues(signup, values)).toEqual({
      email: 'jane@example.com',
      age: '30',
      newsletter: false,
      account: { type: 'company', taxId: 'PL123' },
      tags: [{ name: 'a' }, { name: 'b' }],
    })
  })

  it('fills in what the values leave out', () => {
    expect(formValues(signup, { email: 'jane@example.com' })).toEqual({
      email: 'jane@example.com',
      age: '',
      newsletter: true,
      account: { type: 'personal' },
      tags: [],
    })
  })

  it('shows null and undefined as an empty input', () => {
    expect(state(z.string().nullable(), null)).toBe('')
    expect(state(z.number().optional(), undefined)).toBe('')
  })

  it('formats dates for date inputs', () => {
    expect(state(z.date(), new Date('2026-01-02T00:00:00Z'))).toBe('2026-01-02')
    expect(state(z.iso.date(), '2026-01-02')).toBe('2026-01-02')
    // `datetime-local` shows local time without a zone.
    expect(state(z.iso.datetime(), '2026-01-02T03:04:00.000Z')).toMatch(
      /^2026-01-0[12]T\d\d:\d\d$/
    )
  })

  it('keeps only the fields of the selected variant', () => {
    expect(
      formValues(signup, { account: { type: 'personal', taxId: 'stale' } })
        .account
    ).toEqual({ type: 'personal' })
  })

  it('ignores values of the wrong shape', () => {
    expect(formValues(signup, { tags: 'nope', account: 5 })).toMatchObject({
      account: { type: 'personal' },
      tags: [],
    })
    expect(formValues(signup, null)).toMatchObject({ email: '' })
  })
})

describe('formValues for a node', () => {
  const root = describeSchema(signup)

  it('builds the state of a new array row', () => {
    const tags = root.fields.find(field => field.key === 'tags')

    if (tags?.kind !== 'array') throw new Error('expected an array')

    expect(formValues(tags.element)).toEqual({ name: '' })
  })

  it('builds the state of a union for a chosen variant', () => {
    const account = root.fields.find(field => field.key === 'account')

    if (account?.kind !== 'union') throw new Error('expected a union')

    expect(formValues(account, { type: 'company' })).toEqual({
      type: 'company',
      taxId: '',
    })
  })

  it('accepts the root node in place of the schema', () => {
    expect(formValues(root)).toEqual(formValues(signup))
  })
})

describe('types', () => {
  it('returns a record for a schema and unknown for a node', () => {
    const record: Record<string, unknown> = formValues(signup)
    const root = describeSchema(signup)
    // @ts-expect-error the state of a single node can be any value
    const wrong: Record<string, unknown> = formValues(root.fields[0] ?? root)

    expect(record).toBeDefined()
    expect(wrong).toBeDefined()
  })
})
