import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import * as zm from 'zod/mini'
import { describeSchema } from '@/describe/describeSchema'
import type { FileNode } from '@/describe/types'
import { formValues } from '@/form/formValues'
import {
  parseFormData,
  parseFormDataAsync,
  parseFormValues,
  parseFormValuesAsync,
} from '@/form/parseForm'

describe('labels of options', () => {
  it('come from meta.optionLabels, by the text of the value', () => {
    const schema = z.object({
      role: z
        .enum(['admin', 'user', 'guest'])
        .meta({ optionLabels: { admin: 'Administrator', user: 'Member' } }),
      size: z
        .union([z.literal(1), z.literal(2)])
        .meta({ optionLabels: { 1: 'Small', 2: 'Large' } }),
    })
    const [role, size] = describeSchema(schema).fields

    expect(role).toMatchObject({
      options: [
        { label: 'Administrator', value: 'admin' },
        { label: 'Member', value: 'user' },
        { label: 'Guest', value: 'guest' },
      ],
    })
    expect(size).toMatchObject({
      options: [
        { label: 'Small', value: 1 },
        { label: 'Large', value: 2 },
      ],
    })
  })

  it('label the variants of a union, from any of its options', () => {
    const schema = z.discriminatedUnion('type', [
      z.object({
        type: z.literal('person').meta({
          label: 'Account',
          optionLabels: { person: 'Private person' },
        }),
      }),
      z.object({
        type: z.literal('company').meta({ optionLabels: { company: 'Firm' } }),
      }),
    ])

    expect(describeSchema(schema).discriminator).toMatchObject({
      label: 'Account',
      options: [
        { label: 'Private person', value: 'person' },
        { label: 'Firm', value: 'company' },
      ],
    })
  })

  it('label the options of an array of enums', () => {
    const schema = z.object({
      sizes: z.array(z.enum(['s', 'l']).meta({ optionLabels: { s: 'Small' } })),
    })

    expect(describeSchema(schema).fields[0]).toMatchObject({
      element: {
        options: [
          { label: 'Small', value: 's' },
          { label: 'L', value: 'l' },
        ],
      },
    })
  })
})

describe('schemas with async checks', () => {
  const schema = z.object({
    email: z.email().refine(async email => email !== 'taken@example.com', {
      error: 'Already registered',
    }),
    age: z.number().optional(),
  })

  it('parseFormValuesAsync validates the form state', async () => {
    expect(
      await parseFormValuesAsync(schema, {
        email: 'jane@example.com',
        age: '30',
      })
    ).toEqual({ success: true, data: { email: 'jane@example.com', age: 30 } })

    expect(
      await parseFormValuesAsync(schema, {
        email: 'taken@example.com',
        age: '',
      })
    ).toMatchObject({
      success: false,
      errors: { email: 'Already registered' },
    })
  })

  it('parseFormDataAsync validates submitted data', async () => {
    const data = new FormData()

    data.append('email', 'taken@example.com')

    expect(await parseFormDataAsync(schema, data)).toMatchObject({
      success: false,
      errors: { email: 'Already registered' },
    })
  })

  it('uses the message for required fields', async () => {
    expect(
      await parseFormValuesAsync(
        schema,
        { email: '' },
        { requiredMessage: 'Fill this in' }
      )
    ).toMatchObject({ success: false, errors: { email: 'Fill this in' } })
  })

  it('the sync functions say which function to use', () => {
    expect(() => parseFormValues(schema, { email: 'a@b.co' })).toThrow(
      'parseFormValuesAsync'
    )
    const data = new FormData()

    data.append('email', 'jane@example.com')

    expect(() => parseFormData(schema, data)).toThrow('parseFormDataAsync')
  })
})

describe('file fields', () => {
  const png = new File(['12345'], 'photo.png', { type: 'image/png' })
  const schema = z.object({
    avatar: z.file().max(1000).mime(['image/png', 'image/jpeg']),
    cv: z.file().min(1).optional(),
  })

  it('are described with their limits', () => {
    const [avatar, cv] = describeSchema(schema).fields as FileNode[]

    expect(avatar).toMatchObject({
      kind: 'file',
      key: 'avatar',
      required: true,
      accept: ['image/png', 'image/jpeg'],
      maxSize: 1000,
    })
    expect(cv).toMatchObject({ kind: 'file', required: false, minSize: 1 })
    expect(cv).not.toHaveProperty('accept')
  })

  it('work with zod/mini', () => {
    const mini = zm.object({ doc: zm.file().check(zm.maxSize(10)) })

    expect(describeSchema(mini).fields[0]).toMatchObject({
      kind: 'file',
      maxSize: 10,
    })
  })

  it('start empty and hold the file', () => {
    expect(formValues(schema)).toEqual({ avatar: undefined, cv: undefined })
    expect(formValues(schema, { avatar: png })).toEqual({
      avatar: png,
      cv: undefined,
    })
  })

  it('are validated from form state', () => {
    expect(parseFormValues(schema, { avatar: png })).toEqual({
      success: true,
      data: { avatar: png },
    })
    expect(parseFormValues(schema, {})).toMatchObject({
      success: false,
      errors: { avatar: 'Required' },
    })
    expect(
      parseFormValues(schema, {
        avatar: new File(['x'], 'notes.txt', { type: 'text/plain' }),
      })
    ).toMatchObject({ success: false, errors: { avatar: expect.any(String) } })
  })

  it('are read from FormData, where an empty file input is no file', () => {
    const data = new FormData()

    data.append('avatar', png)
    data.append('cv', new File([], '', { type: 'application/octet-stream' }))

    expect(parseFormData(schema, data)).toEqual({
      success: true,
      data: { avatar: png },
    })
  })

  it('read several files posted under one name', () => {
    const gallery = z.object({ photos: z.array(z.file()).min(1) })
    const data = new FormData()
    const other = new File(['abc'], 'other.png', { type: 'image/png' })

    data.append('photos', png)
    data.append('photos', other)

    expect(parseFormData(gallery, data)).toEqual({
      success: true,
      data: { photos: [png, other] },
    })

    const empty = new FormData()

    empty.append('photos', new File([], ''))

    expect(parseFormData(gallery, empty)).toMatchObject({ success: false })
  })

  it('an optional group with a file in it was touched', () => {
    const withGroup = z.object({
      attachment: z.object({ file: z.file() }).optional(),
    })

    expect(parseFormValues(withGroup, { attachment: { file: png } })).toEqual({
      success: true,
      data: { attachment: { file: png } },
    })
    expect(parseFormValues(withGroup, { attachment: {} })).toEqual({
      success: true,
      data: {},
    })
  })
})

describe('intersections', () => {
  const account = z.discriminatedUnion('type', [
    z.object({ type: z.literal('person'), firstName: z.string() }),
    z.object({ type: z.literal('company'), taxId: z.string() }),
  ])

  it('of two objects are one object', () => {
    const schema = z
      .object({ name: z.string(), id: z.string().meta({ hidden: true }) })
      .and(z.object({ age: z.number() }))
    const node = describeSchema(schema)

    expect(node.kind).toBe('object')
    expect(node).toMatchObject({
      hiddenKeys: ['id'],
      fields: [
        { key: 'name', path: 'name' },
        { key: 'age', path: 'age' },
      ],
    })
    expect(
      parseFormValues(schema, { id: '1', name: 'Jane', age: '3' })
    ).toEqual({ success: true, data: { id: '1', name: 'Jane', age: 3 } })
  })

  it('of an object and a union give every variant the shared fields', () => {
    const schema = z.intersection(z.object({ email: z.email() }), account)
    const node = describeSchema(schema)

    expect(node).toMatchObject({
      kind: 'union',
      discriminator: { key: 'type' },
      variants: [
        { value: 'person', fields: [{ key: 'email' }, { key: 'firstName' }] },
        { value: 'company', fields: [{ key: 'email' }, { key: 'taxId' }] },
      ],
    })
    expect(
      parseFormValues(schema, {
        email: 'jane@example.com',
        type: 'company',
        taxId: '123',
      })
    ).toEqual({
      success: true,
      data: { email: 'jane@example.com', type: 'company', taxId: '123' },
    })
  })

  it('keep the order they are written in', () => {
    const node = describeSchema(account.and(z.object({ note: z.string() })))

    expect(node).toMatchObject({
      variants: [
        { fields: [{ key: 'firstName' }, { key: 'note' }] },
        { fields: [{ key: 'taxId' }, { key: 'note' }] },
      ],
    })
  })

  it('work as a nested field', () => {
    const schema = z.object({
      owner: z.object({ name: z.string() }).and(z.object({ age: z.number() })),
    })

    expect(describeSchema(schema).fields[0]).toMatchObject({
      kind: 'object',
      label: 'Owner',
      fields: [{ path: 'owner.name' }, { path: 'owner.age' }],
    })
  })

  it('of anything else are rejected with the path', () => {
    expect(() =>
      describeSchema(z.object({ x: z.string().and(z.string()) }))
    ).toThrow(/Unsupported intersection at "x"/)
    expect(() => describeSchema(account.and(account))).toThrow(
      /Unsupported intersection/
    )
  })
})
