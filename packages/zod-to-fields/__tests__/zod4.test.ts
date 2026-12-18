import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import * as zm from 'zod/mini'
import { z as z3 } from 'zod/v3'
import type { MappedFieldOptions } from '@/types/UtilityTypes'
import { generateFields, handleFieldValue } from '@/utils/formGenerator'
import { isZodEnum, isZodString } from '@/utils/typeGuards/zodTypeGuards'
import { unwrapZodType, zodKeys } from '@/utils/zodHelpers'

describe('wrapped enums', () => {
  it('renders an optional enum as a select with options', () => {
    const schema = z.object({
      color: z.enum(['red', 'green']).optional(),
    })

    expect(generateFields(schema)).toEqual([
      {
        id: 'color',
        label: 'Color',
        name: 'color',
        tag: 'select',
        type: 'select',
        options: [
          { label: 'Red', value: 'red' },
          { label: 'Green', value: 'green' },
        ],
      },
    ])
  })

  it('renders an enum with a default as a select with options', () => {
    const result = handleFieldValue(
      'color',
      z.enum(['red', 'green']).default('red')
    )

    expect(result).toMatchObject({ tag: 'select', type: 'select' })
  })
})

describe('enum entries', () => {
  it('skips reverse mappings of numeric native enums', () => {
    enum Fruits {
      apple,
      banana,
    }

    const result = handleFieldValue('fruit', z.nativeEnum(Fruits))

    expect(result).toMatchObject({
      options: [
        { label: 'Apple', value: 0 },
        { label: 'Banana', value: 1 },
      ],
    })
  })

  it('supports object-literal enums', () => {
    const result = handleFieldValue(
      'size',
      z.enum({ small: 's', large: 'l' } as const)
    )

    expect(result).toMatchObject({
      options: [
        { label: 'Small', value: 's' },
        { label: 'Large', value: 'l' },
      ],
    })
  })
})

describe('unwrapZodType', () => {
  it.each([
    ['optional', z.string().optional()],
    ['nullable', z.string().nullable()],
    ['nullish', z.string().nullish()],
    ['default', z.string().default('a')],
    ['prefault', z.string().prefault('a')],
    ['catch', z.string().catch('a')],
    ['readonly', z.string().readonly()],
    ['nonoptional', z.string().optional().nonoptional()],
    ['refine', z.string().refine(value => value.length > 1)],
    ['transform', z.string().transform(value => value.length)],
    ['pipe', z.string().pipe(z.string().min(1))],
    ['lazy', z.lazy(() => z.string())],
    ['nested wrappers', z.string().optional().nullable().default('a')],
  ])('unwraps %s down to the base string schema', (_name, schema) => {
    expect(isZodString(unwrapZodType(schema))).toBe(true)
  })

  it('infers the unwrapped schema type', () => {
    const fromWrappers: z.ZodString = unwrapZodType(
      z.string().optional().nullable().default('a')
    )
    const fromTransform: z.ZodString = unwrapZodType(
      z.string().transform(value => value.length)
    )
    const fromPreprocess: z.ZodNumber = unwrapZodType(
      z.preprocess(value => Number(value), z.number())
    )
    const fromLazy: z.ZodBoolean = unwrapZodType(z.lazy(() => z.boolean()))

    expect(isZodString(fromWrappers)).toBe(true)
    expect(isZodString(fromTransform)).toBe(true)
    expect(fromPreprocess.def.type).toBe('number')
    expect(fromLazy.def.type).toBe('boolean')
  })

  it('uses the output side of a preprocess pipe', () => {
    const schema = z.preprocess(value => Number(value), z.number())

    expect(handleFieldValue('age', schema)).toMatchObject({ type: 'number' })
  })

  it('rejects Zod 3 schemas with a clear message', () => {
    expect(() =>
      // @ts-expect-error Zod 3 schemas are not accepted
      unwrapZodType(z3.string())
    ).toThrow('Zod 4')
  })
})

describe('nested objects', () => {
  it('generates fields for an optional nested object', () => {
    const schema = z.object({
      address: z.object({ city: z.string() }).optional(),
    })

    expect(generateFields(schema)).toEqual([
      {
        address: {
          fields: [
            {
              id: 'city',
              label: 'City',
              name: 'city',
              tag: 'input',
              type: 'text',
            },
          ],
        },
      },
    ])
  })

  it('reads the description from meta() and from a wrapper', () => {
    const schema = z.object({
      a: z.object({ x: z.string() }).meta({ description: 'From meta' }),
      b: z.object({ x: z.string() }).optional().describe('From wrapper'),
    })

    const fields = generateFields(schema)

    expect(fields[0]).toMatchObject({ a: { description: 'From meta' } })
    expect(fields[1]).toMatchObject({ b: { description: 'From wrapper' } })
  })
})

describe('zodKeys', () => {
  it('looks through defaults and arrays', () => {
    const schema = z.object({
      name: z.string().default('a'),
      tags: z.array(z.object({ label: z.string() })).optional(),
    })

    expect(zodKeys(schema)).toEqual(['name', 'tags.label'])
  })
})

describe('zod/mini schemas', () => {
  it('generates the same fields as classic schemas', () => {
    const schema = zm.object({
      name: zm.string(),
      age: zm.optional(zm.number()),
      color: zm.enum(['red', 'green']),
      address: zm.object({ city: zm.string() }),
    })

    expect(isZodEnum(schema.def.shape.color)).toBe(true)
    expect(generateFields(schema)).toEqual([
      { id: 'name', label: 'Name', name: 'name', tag: 'input', type: 'text' },
      {
        id: 'age',
        label: 'Age',
        name: 'age',
        tag: 'input',
        type: 'number',
        inputMode: 'numeric',
      },
      {
        id: 'color',
        label: 'Color',
        name: 'color',
        tag: 'select',
        type: 'select',
        options: [
          { label: 'Red', value: 'red' },
          { label: 'Green', value: 'green' },
        ],
      },
      {
        address: {
          fields: [
            {
              id: 'city',
              label: 'City',
              name: 'city',
              tag: 'input',
              type: 'text',
            },
          ],
        },
      },
    ])
  })
})

describe('option types', () => {
  it('accepts options for wrapped fields and nested objects', () => {
    const schema = z.object({
      name: z.string().optional(),
      age: z.number().default(1),
      color: z.enum(['red', 'green']).nullable(),
      address: z.object({ city: z.string() }).optional(),
    })

    const options: MappedFieldOptions<typeof schema> = {
      name: { type: 'email' },
      age: { placeholder: 'Age' },
      color: { tag: 'select' },
      address: { city: { type: 'search' } },
    }

    const fields = generateFields(schema, options)

    expect(fields[0]).toMatchObject({ name: 'name', type: 'email' })
    expect(fields[3]).toMatchObject({
      address: { fields: [{ name: 'city', type: 'search' }] },
    })
  })

  it('rejects options that do not match the field type', () => {
    const schema = z.object({ name: z.string() })

    const options: MappedFieldOptions<typeof schema> = {
      // @ts-expect-error a string field cannot be a checkbox
      name: { type: 'checkbox' },
    }

    expect(options).toBeDefined()
  })
})

describe('recursive schemas', () => {
  it('rejects a getter-based recursive object with a clear error', () => {
    const Category = z.object({
      name: z.string(),
      get parent() {
        return Category.optional()
      },
    })

    expect(() => generateFields(Category)).toThrow('Recursive schema')
    expect(() => zodKeys(Category)).toThrow('Recursive schema')
  })

  it('rejects a lazy recursive object with a clear error', () => {
    type Node = { value: string; next?: Node }
    const Node: z.ZodType<Node> = z.object({
      value: z.string(),
      next: z.lazy(() => Node).optional(),
    })
    const schema = z.object({ head: Node })

    expect(() => generateFields(schema)).toThrow('Recursive schema')
  })

  it('rejects recursion through arrays in zodKeys', () => {
    const Tree = z.object({
      label: z.string(),
      get children() {
        return z.array(Tree)
      },
    })

    expect(() => zodKeys(Tree)).toThrow('Recursive schema')
  })

  it('does not hang on a lazy schema that only refers to itself', () => {
    const Loop: z.ZodType = z.lazy(() => Loop.optional())

    expect(() => unwrapZodType(Loop)).toThrow('Recursive schema')
  })

  it('still allows the same object schema in sibling fields', () => {
    const Address = z.object({ city: z.string() })
    const schema = z.object({ billing: Address, shipping: Address })

    expect(zodKeys(schema)).toEqual(['billing.city', 'shipping.city'])
    expect(generateFields(schema)).toHaveLength(2)
  })
})

describe('descriptions on wrappers', () => {
  it('finds a description set between two wrappers', () => {
    const schema = z.object({
      address: z
        .object({ city: z.string() })
        .optional()
        .describe('Middle')
        .nullable(),
    })

    expect(generateFields(schema)[0]).toMatchObject({
      address: { description: 'Middle' },
    })
  })
})

describe('mixed native enums', () => {
  it('keeps string members and skips numeric reverse mappings', () => {
    enum Mixed {
      zero,
      one,
      text = 'text',
    }

    expect(handleFieldValue('mixed', z.nativeEnum(Mixed))).toMatchObject({
      options: [
        { label: 'Zero', value: 0 },
        { label: 'One', value: 1 },
        { label: 'Text', value: 'text' },
      ],
    })
  })
})
