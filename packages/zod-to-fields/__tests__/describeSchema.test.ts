import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import * as zm from 'zod/mini'
import { z as z3 } from 'zod/v3'
import { describeSchema } from '@/describe/describeSchema'
import type { FieldNode, FieldOption, UnionVariant } from '@/describe/types'
import * as entry from '@/index'

/** Describes a single field schema and returns its node. */
const field = (schema: z.ZodType, key = 'value'): FieldNode => {
  const node = describeSchema(z.object({ [key]: schema })).fields[0]

  if (!node) throw new Error('field was not described')

  return node
}

describe('leaf fields', () => {
  it('describes a string field', () => {
    expect(field(z.string(), 'city')).toEqual({
      kind: 'string',
      key: 'city',
      path: 'city',
      label: 'City',
      required: true,
      nullable: false,
      meta: {},
    })
  })

  it('describes number and boolean fields', () => {
    expect(field(z.number())).toMatchObject({ kind: 'number', int: false })
    expect(field(z.boolean())).toMatchObject({ kind: 'boolean' })
  })

  it.each([
    ['firstName', 'First name'],
    ['first_name', 'First name'],
    ['zip-code', 'Zip code'],
    ['userID', 'User ID'],
    ['age', 'Age'],
  ])('turns the key %p into the label %p', (key, label) => {
    expect(field(z.string(), key).label).toBe(label)
  })

  it('prefers the label, then the title, from metadata', () => {
    expect(field(z.string().meta({ label: 'E-mail' })).label).toBe('E-mail')
    expect(field(z.string().meta({ title: 'Mail' })).label).toBe('Mail')
    expect(
      field(z.string().meta({ label: 'E-mail', title: 'Mail' })).label
    ).toBe('E-mail')
  })

  it('returns metadata set on the field', () => {
    const node = field(
      z.string().meta({ placeholder: 'you@example.com', component: 'fancy' })
    )

    expect(node.meta).toEqual({
      placeholder: 'you@example.com',
      component: 'fancy',
    })
  })

  it('merges metadata from every wrapper, outermost winning', () => {
    const node = field(
      z
        .string()
        .meta({ label: 'Inner', placeholder: 'inner' })
        .optional()
        .meta({ label: 'Outer' })
    )

    expect(node.meta).toEqual({ label: 'Outer', placeholder: 'inner' })
    expect(node.label).toBe('Outer')
  })

  it('keeps the description from describe()', () => {
    expect(field(z.string().describe('Your city')).meta.description).toBe(
      'Your city'
    )
  })
})

describe('required, nullable and default values', () => {
  it.each([
    ['plain', z.string(), true],
    ['optional', z.string().optional(), false],
    ['nullable', z.string().nullable(), false],
    ['nullish', z.string().nullish(), false],
    ['default', z.string().default('a'), false],
    ['prefault', z.string().prefault('a'), false],
    ['catch', z.string().catch('a'), false],
    ['nonoptional', z.string().optional().nonoptional(), true],
    ['readonly', z.string().readonly(), true],
    ['transform', z.string().transform(value => value.length), true],
  ])('%s: required is %p', (_name, schema, required) => {
    expect(field(schema).required).toBe(required)
  })

  it('reports nullable fields', () => {
    expect(field(z.string().nullable()).nullable).toBe(true)
    expect(field(z.string().nullish()).nullable).toBe(true)
    expect(field(z.string().optional()).nullable).toBe(false)
  })

  it('exposes the default value', () => {
    expect(field(z.string().default('a')).defaultValue).toBe('a')
    expect(field(z.number().prefault(3)).defaultValue).toBe(3)
    expect(field(z.boolean().default(false)).defaultValue).toBe(false)
    expect('defaultValue' in field(z.string())).toBe(false)
  })
})

describe('lazy schemas', () => {
  it('describes the schema a lazy schema resolves to', () => {
    expect(field(z.lazy(() => z.string().min(2)))).toMatchObject({
      kind: 'string',
      minLength: 2,
    })
  })

  it('rejects a lazy schema that only refers to itself', () => {
    const loop: z.ZodType = z.lazy(() => loop)

    expect(() => field(loop)).toThrow('Recursive schema')
  })

  it('rejects an object that contains itself through a getter', () => {
    const category = z.object({
      name: z.string(),
      get children() {
        return z.array(category)
      },
    })

    expect(() => describeSchema(category)).toThrow(
      'Recursive schema at "children.*"'
    )
  })
})

describe('strings', () => {
  it.each([
    ['email', z.email()],
    ['url', z.url()],
    ['uuid', z.uuid()],
    ['e164', z.e164()],
    ['time', z.iso.time()],
    ['email', z.string().email()],
  ])('reports the %s format', (format, schema) => {
    expect(field(schema)).toMatchObject({ kind: 'string', format })
  })

  it('reports length limits', () => {
    expect(field(z.string().min(2).max(10))).toMatchObject({
      minLength: 2,
      maxLength: 10,
    })
    expect(field(z.string().length(4))).toMatchObject({
      minLength: 4,
      maxLength: 4,
    })
  })

  it('describes the input side of a transform', () => {
    expect(field(z.string().transform(Number)).kind).toBe('string')
    expect(field(z.preprocess(String, z.number())).kind).toBe('number')
  })
})

describe('numbers', () => {
  it('reports integers', () => {
    expect(field(z.int())).toMatchObject({ kind: 'number', int: true })
    expect(field(z.number().int())).toMatchObject({ int: true })
    expect(field(z.coerce.number())).toMatchObject({ int: false })
  })

  it('reports inclusive limits', () => {
    expect(field(z.number().min(1).max(5))).toMatchObject({ min: 1, max: 5 })
  })

  it('leaves exclusive limits out', () => {
    const node = field(z.number().gt(0).lt(10))

    expect('min' in node).toBe(false)
    expect('max' in node).toBe(false)
  })
})

describe('dates', () => {
  it.each([
    ['date', z.date()],
    ['iso-date', z.iso.date()],
    ['iso-datetime', z.iso.datetime()],
  ])('describes %s', (format, schema) => {
    expect(field(schema)).toMatchObject({ kind: 'date', format })
  })
})

describe('enums', () => {
  it('lists the options of a string enum', () => {
    expect(field(z.enum(['admin', 'power_user']))).toMatchObject({
      kind: 'enum',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Power user', value: 'power_user' },
      ],
    })
  })

  it('uses the member names of a TypeScript enum as labels', () => {
    enum Fruit {
      Apple,
      BloodOrange,
    }

    expect(field(z.enum(Fruit))).toMatchObject({
      options: [
        { label: 'Apple', value: 0 },
        { label: 'Blood orange', value: 1 },
      ],
    })
  })

  it('treats literals as enums', () => {
    expect(field(z.literal(['a', 'b']))).toMatchObject({
      kind: 'enum',
      options: [
        { label: 'A', value: 'a' },
        { label: 'B', value: 'b' },
      ],
    })
    expect(field(z.union([z.literal('a'), z.literal(2)]))).toMatchObject({
      kind: 'enum',
      options: [
        { label: 'A', value: 'a' },
        { label: '2', value: 2 },
      ],
    })
  })

  it('keeps enum wrappers out of the way', () => {
    expect(field(z.enum(['a']).optional().default('a'))).toMatchObject({
      kind: 'enum',
      required: false,
      defaultValue: 'a',
    })
  })
})

describe('objects', () => {
  it('returns the root as an object node', () => {
    const root = describeSchema(z.object({ name: z.string() }))

    expect(root).toMatchObject({ kind: 'object', key: '', path: '' })
    expect(root.fields.map(node => node.key)).toEqual(['name'])
  })

  it('keeps the order of the schema', () => {
    const root = describeSchema(
      z.object({ b: z.string(), a: z.string(), c: z.string() })
    )

    expect(root.fields.map(node => node.key)).toEqual(['b', 'a', 'c'])
  })

  it('builds dot paths for nested objects', () => {
    const node = field(
      z.object({ city: z.string(), geo: z.object({ lat: z.number() }) }),
      'address'
    )

    expect(node).toMatchObject({
      kind: 'object',
      path: 'address',
      label: 'Address',
      fields: [
        { kind: 'string', key: 'city', path: 'address.city' },
        {
          kind: 'object',
          path: 'address.geo',
          fields: [{ kind: 'number', key: 'lat', path: 'address.geo.lat' }],
        },
      ],
    })
  })

  it('describes optional nested objects', () => {
    expect(field(z.object({ a: z.string() }).optional())).toMatchObject({
      kind: 'object',
      required: false,
    })
  })

  it('accepts a wrapped object as the root', () => {
    const root = describeSchema(
      z.object({ a: z.string() }).refine(value => value.a !== 'x')
    )

    expect(root.fields).toHaveLength(1)
  })
})

describe('arrays', () => {
  it('describes an array of objects', () => {
    const node = field(
      z
        .array(z.object({ name: z.string() }))
        .min(1)
        .max(3),
      'tags'
    )

    expect(node).toMatchObject({
      kind: 'array',
      key: 'tags',
      path: 'tags',
      label: 'Tags',
      minItems: 1,
      maxItems: 3,
      element: {
        kind: 'object',
        key: '*',
        path: 'tags.*',
        label: 'Tags',
        fields: [{ kind: 'string', key: 'name', path: 'tags.*.name' }],
      },
    })
  })

  it('describes an array of enums', () => {
    expect(field(z.array(z.enum(['a', 'b'])), 'letters')).toMatchObject({
      kind: 'array',
      element: {
        kind: 'enum',
        path: 'letters.*',
        options: [
          { label: 'A', value: 'a' },
          { label: 'B', value: 'b' },
        ],
      },
    })
  })

  it('leaves item limits out when there are none', () => {
    const node = field(z.array(z.string()))

    expect('minItems' in node).toBe(false)
    expect('maxItems' in node).toBe(false)
  })

  it('uses the label from the element metadata', () => {
    const node = field(z.array(z.string().meta({ label: 'Tag' })), 'tags')

    expect(node).toMatchObject({ label: 'Tags', element: { label: 'Tag' } })
  })
})

describe('discriminated unions', () => {
  const contact = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('email'), address: z.email() }),
    z.object({ kind: z.literal('phone'), number: z.e164() }),
  ])

  it('describes the discriminator and one variant per value', () => {
    expect(field(contact, 'contact')).toEqual({
      kind: 'union',
      key: 'contact',
      path: 'contact',
      label: 'Contact',
      required: true,
      nullable: false,
      meta: {},
      discriminator: {
        kind: 'enum',
        key: 'kind',
        path: 'contact.kind',
        label: 'Kind',
        required: true,
        nullable: false,
        meta: {},
        options: [
          { label: 'Email', value: 'email' },
          { label: 'Phone', value: 'phone' },
        ],
      },
      variants: [
        {
          value: 'email',
          fields: [
            {
              kind: 'string',
              format: 'email',
              key: 'address',
              path: 'contact.address',
              label: 'Address',
              required: true,
              nullable: false,
              meta: {},
            },
          ],
        },
        {
          value: 'phone',
          fields: [
            {
              kind: 'string',
              format: 'e164',
              key: 'number',
              path: 'contact.number',
              label: 'Number',
              required: true,
              nullable: false,
              meta: {},
            },
          ],
        },
      ],
    })
  })

  it('supports a boolean discriminator', () => {
    const node = field(
      z.discriminatedUnion('isCompany', [
        z.object({ isCompany: z.literal(true), taxId: z.string() }),
        z.object({ isCompany: z.literal(false) }),
      ])
    )

    expect(node).toMatchObject({
      kind: 'union',
      discriminator: {
        label: 'Is company',
        options: [
          { label: 'True', value: true },
          { label: 'False', value: false },
        ],
      },
      variants: [
        { value: true, fields: [{ key: 'taxId' }] },
        { value: false, fields: [] },
      ],
    })
  })

  it('adds one variant for each value of a shared option', () => {
    const node = field(
      z.discriminatedUnion('kind', [
        z.object({ kind: z.literal(['a', 'b']), shared: z.string() }),
        z.object({ kind: z.literal('c') }),
      ])
    )

    expect(node).toMatchObject({
      variants: [
        { value: 'a', fields: [{ key: 'shared' }] },
        { value: 'b', fields: [{ key: 'shared' }] },
        { value: 'c', fields: [] },
      ],
    })
  })

  it('reads the discriminator label from metadata', () => {
    const node = field(
      z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('a').meta({ label: 'Contact by' }) }),
        z.object({ kind: z.literal('b') }),
      ])
    )

    expect(node).toMatchObject({ discriminator: { label: 'Contact by' } })
  })

  it('accepts a discriminated union as the root', () => {
    const root = describeSchema(contact)

    expect(root).toMatchObject({
      kind: 'union',
      path: '',
      discriminator: { path: 'kind' },
      variants: [
        { value: 'email', fields: [{ path: 'address' }] },
        { value: 'phone', fields: [{ path: 'number' }] },
      ],
    })
  })
})

describe('hidden fields', () => {
  it('leaves hidden fields out', () => {
    const root = describeSchema(
      z.object({
        id: z.string().meta({ hidden: true }),
        name: z.string(),
        token: z.string().meta({ hidden: true }).optional(),
      })
    )

    expect(root.fields.map(node => node.key)).toEqual(['name'])
  })

  it('does not look at the type of a hidden field', () => {
    const root = describeSchema(
      z.object({ id: z.bigint().meta({ hidden: true }), name: z.string() })
    )

    expect(root.fields.map(node => node.key)).toEqual(['name'])
  })

  it('leaves hidden fields out of union variants', () => {
    const root = describeSchema(
      z.discriminatedUnion('kind', [
        z.object({
          kind: z.literal('a'),
          secret: z.string().meta({ hidden: true }),
        }),
      ])
    )

    expect(root.variants).toEqual([
      { value: 'a', fields: [], hiddenKeys: ['secret'] },
    ])
  })

  it('lists the keys of hidden fields, so their values can be carried', () => {
    const root = describeSchema(
      z.object({ id: z.bigint().meta({ hidden: true }), name: z.string() })
    )

    expect(root.hiddenKeys).toEqual(['id'])
    expect(describeSchema(z.object({ name: z.string() }))).not.toHaveProperty(
      'hiddenKeys'
    )
  })
})

describe('errors', () => {
  it('names the type and the path of an unsupported field', () => {
    const schema = z.object({ user: z.object({ id: z.bigint() }) })

    expect(() => describeSchema(schema)).toThrow(
      'Unsupported Zod type "bigint" at "user.id". Supported: string, number, boolean, date, file, enum, literal, object, array, intersection and discriminated union. To leave the field out, add .meta({ hidden: true }) to it.'
    )
  })

  it('points to discriminated unions for a plain union', () => {
    const schema = z.object({ value: z.union([z.string(), z.number()]) })

    expect(() => describeSchema(schema)).toThrow(
      'Unsupported Zod type "union" at "value". Use z.discriminatedUnion() for conditional fields, or a union of string and number literals for a list of options. To leave the field out, add .meta({ hidden: true }) to it.'
    )
  })

  it('includes the array element in the path', () => {
    const schema = z.object({ rows: z.array(z.object({ id: z.bigint() })) })

    expect(() => describeSchema(schema)).toThrow('at "rows.*.id"')
  })

  it('rejects a root that is not an object or a discriminated union', () => {
    expect(() => describeSchema(z.string())).toThrow(
      'describeSchema expects a z.object() or z.discriminatedUnion() schema, but got "string".'
    )
    expect(() => describeSchema(z.array(z.string()))).toThrow('but got "array"')
  })

  it('rejects union options that are not objects', () => {
    const inner = z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('a') }),
      z.object({ kind: z.literal('b') }),
    ])
    const schema = z.object({
      value: z.discriminatedUnion('kind', [
        inner,
        z.object({ kind: z.literal('c') }),
      ]),
    })

    expect(() => describeSchema(schema)).toThrow(
      'Unsupported discriminated union at "value": every option has to be a z.object(), but got "union".'
    )
  })

  it('rejects discriminator values that cannot be options', () => {
    const schema = z.object({
      value: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal(null) }),
        z.object({ kind: z.literal('a') }),
      ]),
    })

    expect(() => describeSchema(schema)).toThrow(
      'Unsupported discriminator value null at "value.kind": use string, number or boolean literals.'
    )
  })

  it('rejects recursive schemas with the path', () => {
    type Category = { name: string; children: Category[] }

    const category: z.ZodType<Category> = z.object({
      name: z.string(),
      children: z.array(z.lazy(() => category)),
    })

    expect(() => describeSchema(category)).toThrow(
      'Recursive schema at "children.*"'
    )
  })

  it('allows the same schema in two places', () => {
    const address = z.object({ city: z.string() })
    const root = describeSchema(z.object({ home: address, work: address }))

    expect(root.fields.map(node => node.path)).toEqual(['home', 'work'])
  })

  it('rejects Zod 3 schemas', () => {
    const schema = z3.object({ name: z3.string() })

    expect(() => describeSchema(schema as never)).toThrow(
      'zod-to-fields requires Zod 4 schemas'
    )
  })
})

describe('zod/mini', () => {
  it('describes schemas built with zod/mini', () => {
    const root = describeSchema(
      zm.object({
        name: zm.string().check(zm.minLength(2)),
        email: zm.optional(zm.email()),
        role: zm._default(zm.enum(['admin', 'user']), 'user'),
      })
    )

    expect(root.fields).toMatchObject([
      { kind: 'string', key: 'name', minLength: 2, required: true },
      { kind: 'string', key: 'email', format: 'email', required: false },
      { kind: 'enum', key: 'role', defaultValue: 'user' },
    ])
  })
})

describe('package entry and types', () => {
  it('exports the six functions and nothing else', () => {
    expect(Object.keys(entry).sort()).toEqual([
      'describeSchema',
      'formValues',
      'parseFormData',
      'parseFormDataAsync',
      'parseFormValues',
      'parseFormValuesAsync',
    ])
    expect(entry.describeSchema).toBe(describeSchema)
  })

  it('types the root by the kind of schema', () => {
    const object = describeSchema(z.object({ role: z.enum(['a']) }))
    const fields: FieldNode[] = object.fields

    const union = describeSchema(
      z.discriminatedUnion('kind', [z.object({ kind: z.literal('a') })])
    )
    const variants: UnionVariant[] = union.variants

    for (const node of fields) {
      if (node.kind === 'enum') {
        const options: FieldOption[] = node.options

        expect(options).toHaveLength(1)
      }
    }

    expect(variants).toHaveLength(1)
  })

  it('types the metadata keys', () => {
    z.string().meta({ label: 'Name', placeholder: 'Jane', hidden: false })
    // @ts-expect-error hidden is a boolean
    z.string().meta({ hidden: 'yes' })
    // @ts-expect-error label is a string
    z.string().meta({ label: 1 })
  })
})
