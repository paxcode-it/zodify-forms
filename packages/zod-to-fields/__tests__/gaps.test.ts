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
