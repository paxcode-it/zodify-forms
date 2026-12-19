import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { describeSchema } from 'zod-to-fields'
import { signupSchema } from '../src/schema'
import {
  getAt,
  initialValue,
  inputType,
  joinPath,
  parseValues,
  setAt,
  toErrors,
  variantValue,
} from '../src/shared/form-state'

const leaf = (schema: z.ZodType) => {
  const node = describeSchema(z.object({ value: schema })).fields[0]

  if (!node) throw new Error('no field')

  return node
}

/** A field that renders as an `<input>`. */
const inputNode = (schema: z.ZodType) => {
  const node = leaf(schema)

  if (
    node.kind !== 'string' &&
    node.kind !== 'number' &&
    node.kind !== 'date'
  ) {
    throw new Error(`${node.kind} is not an input`)
  }

  return node
}

/** Parses the text of a single input for a field of the given schema. */
const parseText = (schema: z.ZodType, text: string): unknown =>
  (
    parseValues(describeSchema(z.object({ value: schema })), {
      value: text,
    }) as { value: unknown }
  ).value

describe('initialValue', () => {
  it('builds the starting state of a form', () => {
    expect(initialValue(describeSchema(signupSchema))).toEqual({
      email: '',
      age: '',
      newsletter: true,
      account: { type: 'personal' },
      tags: [],
    })
  })

  it('starts inputs with the text of the default value', () => {
    expect(initialValue(leaf(z.string().default('a')))).toBe('a')
    expect(initialValue(leaf(z.number().default(3)))).toBe('3')
    expect(initialValue(leaf(z.date().default(new Date('2026-01-02'))))).toBe(
      '2026-01-02'
    )
    expect(initialValue(leaf(z.iso.date().default('2026-01-02')))).toBe(
      '2026-01-02'
    )
  })

  it('starts booleans unchecked', () => {
    expect(initialValue(leaf(z.boolean()))).toBe(false)
  })

  it('starts a required enum on its first option', () => {
    expect(initialValue(leaf(z.enum(['a', 'b'])))).toBe('a')
    expect(initialValue(leaf(z.enum(['a', 'b']).default('b')))).toBe('b')
    expect(initialValue(leaf(z.enum(['a', 'b']).optional()))).toBeUndefined()
  })
})

describe('variantValue', () => {
  it('builds the state of a union for one variant', () => {
    const account = describeSchema(signupSchema).fields[3]

    if (account?.kind !== 'union') throw new Error('expected a union')

    expect(variantValue(account, 'company')).toEqual({
      type: 'company',
      taxId: '',
    })
  })
})

describe('paths', () => {
  it('joins keys into dot paths', () => {
    expect(joinPath('', 'email')).toBe('email')
    expect(joinPath('tags', 0)).toBe('tags.0')
  })

  it('reads a value at a path', () => {
    const values = { tags: [{ name: 'a' }] }

    expect(getAt(values, 'tags.0.name')).toBe('a')
    expect(getAt(values, '')).toBe(values)
    expect(getAt(values, 'missing.deep')).toBeUndefined()
  })

  it('writes a value at a path without changing the original', () => {
    const values = { account: { type: 'personal' }, tags: [{ name: 'a' }] }
    const next = setAt(values, 'tags.0.name', 'b')

    expect(next).toEqual({
      account: { type: 'personal' },
      tags: [{ name: 'b' }],
    })
    expect(values.tags[0]?.name).toBe('a')
    expect(Array.isArray((next as typeof values).tags)).toBe(true)
  })
})

describe('inputType', () => {
  it('picks the input type from the node', () => {
    expect(inputType(inputNode(z.string()))).toBe('text')
    expect(inputType(inputNode(z.email()))).toBe('email')
    expect(inputType(inputNode(z.url()))).toBe('url')
    expect(inputType(inputNode(z.number()))).toBe('number')
    expect(inputType(inputNode(z.iso.date()))).toBe('date')
    expect(inputType(inputNode(z.date()))).toBe('date')
    expect(inputType(inputNode(z.iso.datetime()))).toBe('datetime-local')
  })
})

describe('parseValues', () => {
  it('turns the state of a form into the values the schema expects', () => {
    const values = parseValues(describeSchema(signupSchema), {
      email: 'jane@example.com',
      age: '30',
      newsletter: false,
      account: { type: 'company', taxId: 'PL123' },
      tags: [{ name: 'a' }, { name: '' }],
    })

    expect(values).toEqual({
      email: 'jane@example.com',
      age: 30,
      newsletter: false,
      account: { type: 'company', taxId: 'PL123' },
      tags: [{ name: 'a' }, { name: undefined }],
    })
  })

  it('treats an empty input as no value', () => {
    expect(parseText(z.string().optional(), '')).toBeUndefined()
    expect(parseText(z.number().optional(), '')).toBeUndefined()
    expect(parseText(z.string().nullable(), '')).toBeNull()
  })

  it('parses numbers and dates', () => {
    expect(parseText(z.number(), '1.5')).toBe(1.5)
    expect(parseText(z.iso.date(), '2026-01-02')).toBe('2026-01-02')
    expect(parseText(z.date(), '2026-01-02')).toEqual(new Date('2026-01-02'))
    expect(parseText(z.iso.datetime(), '2026-01-02T03:04')).toBe(
      new Date('2026-01-02T03:04').toISOString()
    )
  })

  it('keeps only the fields of the selected variant', () => {
    const root = describeSchema(
      z.discriminatedUnion('type', [
        z.object({ type: z.literal('a'), count: z.number() }),
        z.object({ type: z.literal('b') }),
      ])
    )

    expect(parseValues(root, { type: 'a', count: '2' })).toEqual({
      type: 'a',
      count: 2,
    })
    expect(parseValues(root, { type: 'b', count: '2' })).toEqual({ type: 'b' })
  })

  it('turns an unselected nullable enum into null', () => {
    expect(parseText(z.enum(['a']).nullable(), undefined as never)).toBeNull()
  })
})

describe('toErrors', () => {
  it('maps the first issue of every field to its path', () => {
    const result = signupSchema.safeParse({
      email: 'nope',
      newsletter: true,
      account: { type: 'company' },
      tags: [{ name: '' }],
    })

    if (result.success) throw new Error('expected a failure')

    const errors = toErrors(result.error)

    expect(Object.keys(errors).sort()).toEqual([
      'account.taxId',
      'email',
      'tags.0.name',
    ])
    expect(errors.email).toBe('Invalid email address')
  })
})
