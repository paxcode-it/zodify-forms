/**
 * Gaps that the first review left open. Each block names the behaviour
 * that was wrong.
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

describe('a default from a function is read every time', () => {
  it('gives each form its own value', () => {
    let count = 0
    const schema = z.object({
      token: z.string().default(() => `token-${++count}`),
    })

    expect(formValues(schema)).toEqual({ token: 'token-1' })
    expect(formValues(schema)).toEqual({ token: 'token-2' })
  })

  it('reads it again from the node', () => {
    let count = 0
    const schema = z.object({ n: z.number().prefault(() => ++count) })
    const [node] = describeSchema(schema).fields

    expect(node?.defaultValue).toBe(1)
    expect(node?.defaultValue).toBe(2)
  })

  it('still lists the default among the keys of the node', () => {
    const [node] = describeSchema(
      z.object({ role: z.string().default('user') })
    ).fields

    expect({ ...node }).toMatchObject({ defaultValue: 'user' })
    expect(Object.keys(node ?? {})).toContain('defaultValue')
  })
})

describe('a number field accepts only decimal numbers', () => {
  const schema = z.object({ amount: z.number() })

  it.each(['0x10', '0b11', '0o7', 'Infinity', '12abc', '1,5'])(
    'rejects %p',
    text => {
      const result = parseFormValues(schema, { amount: text })

      expect(result.success).toBe(false)
    }
  )

  it.each([
    ['12', 12],
    [' 12 ', 12],
    ['-1.5', -1.5],
    ['.5', 0.5],
    ['1e3', 1000],
    ['+7', 7],
  ])('reads %p', (text, value) => {
    expect(parseFormValues(schema, { amount: text })).toEqual({
      success: true,
      data: { amount: value },
    })
  })
})

describe('rows posted with gaps in their indexes', () => {
  const schema = z.object({
    members: z.array(z.object({ name: z.string().min(2) })),
  })

  it('reports a message under the posted index', () => {
    const result = parseFormData(
      schema,
      formData([
        ['members.0.name', 'Jane'],
        ['members.2.name', 'x'],
      ])
    )

    expect(result).toMatchObject({
      success: false,
      errors: { 'members.2.name': expect.any(String) },
    })
    expect(Object.keys((result as { errors: object }).errors)).toEqual([
      'members.2.name',
    ])
  })

  it('does the same for rows inside rows', () => {
    const nested = z.object({
      teams: z.array(
        z.object({ members: z.array(z.object({ name: z.string().min(2) })) })
      ),
    })
    const result = parseFormData(
      nested,
      formData([
        ['teams.3.members.1.name', 'Jane'],
        ['teams.3.members.5.name', 'x'],
      ])
    )

    expect(result).toMatchObject({
      success: false,
      errors: { 'teams.3.members.5.name': expect.any(String) },
    })
  })

  it('still returns the rows in order', () => {
    expect(
      parseFormData(
        schema,
        formData([
          ['members.4.name', 'John'],
          ['members.1.name', 'Jane'],
        ])
      )
    ).toEqual({
      success: true,
      data: { members: [{ name: 'Jane' }, { name: 'John' }] },
    })
  })
})

describe('found in the review of 0.3', () => {
  it('an untouched optional group with a computed default is no value', () => {
    let count = 0
    const schema = z.object({
      meta: z
        .object({
          id: z.string().default(() => `id-${++count}`),
          name: z.string(),
        })
        .optional(),
    })

    expect(parseFormValues(schema, formValues(schema))).toEqual({
      success: true,
      data: {},
    })
    // Filling in another field of the group makes it a value again.
    expect(
      parseFormValues(schema, { meta: { id: 'id-9', name: 'Jane' } })
    ).toEqual({ success: true, data: { meta: { id: 'id-9', name: 'Jane' } } })
  })

  it('a default that follows the clock does not make a group touched', async () => {
    const schema = z.object({
      visit: z
        .object({
          at: z.iso.datetime().default(() => new Date().toISOString()),
          who: z.string(),
        })
        .optional(),
    })
    const state = formValues(schema)

    await new Promise(resolve => setTimeout(resolve, 5))

    expect(parseFormValues(schema, state)).toEqual({ success: true, data: {} })
  })

  it('a changed fixed default still makes its group a value', () => {
    const schema = z.object({
      shipping: z
        .object({
          method: z.enum(['standard', 'express']).default('standard'),
          address: z.string(),
        })
        .optional(),
    })

    expect(parseFormValues(schema, formValues(schema))).toEqual({
      success: true,
      data: {},
    })
    expect(
      parseFormValues(schema, { shipping: { method: 'express', address: '' } })
    ).toMatchObject({
      success: false,
      errors: { 'shipping.address': 'Required' },
    })
  })

  it('the default of a node can be set', () => {
    const [node] = describeSchema(
      z.object({ role: z.string().default('user') })
    ).fields

    if (node) node.defaultValue = 'admin'

    expect(node?.defaultValue).toBe('admin')
  })

  it('an intersection lists a key once, as a field when one side shows it', () => {
    const node = describeSchema(
      z
        .object({ id: z.string().meta({ hidden: true }), name: z.string() })
        .and(z.object({ id: z.string(), age: z.number() }))
    )

    expect(node).toMatchObject({
      kind: 'object',
      fields: [{ key: 'name' }, { key: 'id' }, { key: 'age' }],
    })
    expect(node).not.toHaveProperty('hiddenKeys')
  })

  it('an intersection leaves the discriminator to the union', () => {
    const node = describeSchema(
      z
        .object({ type: z.string(), email: z.email() })
        .and(
          z.discriminatedUnion('type', [
            z.object({ type: z.literal('a') }),
            z.object({ type: z.literal('b'), extra: z.string() }),
          ])
        )
    )

    expect(node).toMatchObject({
      kind: 'union',
      variants: [
        { value: 'a', fields: [{ key: 'email' }] },
        { value: 'b', fields: [{ key: 'email' }, { key: 'extra' }] },
      ],
    })
  })
})
