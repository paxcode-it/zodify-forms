import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { describeSchema } from 'zod-to-fields'
import { getAt, inputType, joinPath, setAt } from '../src/shared/form-state'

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
