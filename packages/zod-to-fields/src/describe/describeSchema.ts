import type * as z4 from 'zod/v4/core'
import { globalRegistry } from 'zod/v4/core'

import type {
  ArrayNode,
  DateNode,
  EnumNode,
  FieldMeta,
  FieldNode,
  FieldOption,
  FileNode,
  NodeBase,
  NumberNode,
  ObjectNode,
  StringNode,
  UnionNode,
  UnionVariant,
} from '@/describe/types'
import { recursiveSchemaError, unwrapChain } from '@/describe/unwrap'

/** Where a field sits in the schema while it is being described. */
type Position = {
  key: string
  path: string
  /** Key the default label is derived from. */
  labelKey: string
  /** Objects, arrays and unions that contain the field, to detect cycles. */
  ancestors: z4.$ZodType[]
}

const NOT_REQUIRED = new Set([
  'optional',
  'nullable',
  'default',
  'prefault',
  'catch',
])

const DATE_FORMATS: Record<string, 'iso-date' | 'iso-datetime'> = {
  date: 'iso-date',
  datetime: 'iso-datetime',
}

const INTEGER_FORMATS = new Set(['safeint', 'int32', 'uint32'])

const HIDE_HINT = 'To leave the field out, add .meta({ hidden: true }) to it.'

/** `firstName`, `first_name` and `first-name` all become `First name`. */
const humanize = (key: string): string => {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map(word =>
      word.length > 1 && word === word.toUpperCase() ? word : word.toLowerCase()
    )
    .join(' ')

  return words.charAt(0).toUpperCase() + words.slice(1)
}

const typeOf = (schema: z4.$ZodType): string => schema._zod.def.type

const childPath = (parentPath: string, key: string): string =>
  parentPath ? `${parentPath}.${key}` : key

/** Definitions of the checks added with `.min()`, `.max()`, `.int()`, ... */
const checkDefs = (schema: z4.$ZodType): Array<Record<string, unknown>> =>
  (schema._zod.def.checks ?? []).map(
    check => check._zod.def as unknown as Record<string, unknown>
  )

/** Metadata of every schema in the chain. An outer wrapper wins. */
const mergeMeta = (chain: z4.$ZodType[]): FieldMeta =>
  Object.assign(
    {},
    ...[...chain].reverse().map(schema => globalRegistry.get(schema))
  )

const labelFrom = (meta: FieldMeta, key: string): string => {
  if (typeof meta.label === 'string') return meta.label
  if (typeof meta.title === 'string') return meta.title

  return humanize(key)
}

const describeBase = (chain: z4.$ZodType[], position: Position): NodeBase => {
  const meta = mergeMeta(chain)

  // `.nonoptional()` cancels an `.optional()` inside it, so only the
  // outermost of these wrappers decides.
  const decisive = chain.find(
    schema =>
      NOT_REQUIRED.has(typeOf(schema)) || typeOf(schema) === 'nonoptional'
  )
  return {
    key: position.key,
    path: position.path,
    label: labelFrom(meta, position.labelKey),
    required: !decisive || typeOf(decisive) === 'nonoptional',
    nullable: chain.some(schema => typeOf(schema) === 'nullable'),
    meta,
  }
}

const describeString = (base: NodeBase, schema: z4.$ZodString): FieldNode => {
  const checks = checkDefs(schema)
  const formatDef = [
    schema._zod.def as unknown as Record<string, unknown>,
    ...checks.filter(check => check.check === 'string_format'),
  ].find(def => typeof def.format === 'string')
  const format = formatDef?.format as string | undefined
  const dateFormat = format ? DATE_FORMATS[format] : undefined

  if (dateFormat) {
    const node: DateNode = { ...base, kind: 'date', format: dateFormat }

    if (typeof formatDef?.precision === 'number') {
      node.precision = formatDef.precision
    }

    if (formatDef?.local === true) node.local = true

    return node
  }

  const node: StringNode = { ...base, kind: 'string' }

  if (format) node.format = format

  for (const check of checks) {
    if (check.check === 'min_length') node.minLength = check.minimum as number
    if (check.check === 'max_length') node.maxLength = check.maximum as number
    if (check.check === 'length_equals') {
      node.minLength = check.length as number
      node.maxLength = check.length as number
    }
  }

  return node
}

const describeNumber = (base: NodeBase, schema: z4.$ZodNumber): NumberNode => {
  const checks = checkDefs(schema)
  const formats = [
    (schema._zod.def as z4.$ZodNumberFormatDef).format,
    ...checks.map(check => check.format),
  ]

  const node: NumberNode = {
    ...base,
    kind: 'number',
    int: formats.some(format => INTEGER_FORMATS.has(format as string)),
  }

  for (const check of checks) {
    if (!check.inclusive) continue
    if (check.check === 'greater_than') node.min = check.value as number
    if (check.check === 'less_than') node.max = check.value as number
  }

  return node
}

const toOption = (
  value: FieldOption['value'],
  labels: FieldMeta['optionLabels'],
  name?: string
): FieldOption => ({
  label: labels?.[String(value)] ?? humanize(name ?? String(value)),
  value,
})

/**
 * Options of `z.enum([...])`, `z.enum({...})` and TypeScript enums. Numeric
 * TypeScript enums also contain reverse mappings (`{ 0: 'Apple' }`), which
 * are not real members and are skipped.
 */
const enumOptions = (
  entries: z4.util.EnumLike,
  labels: FieldMeta['optionLabels']
): FieldOption[] => {
  const numericValues = new Set(
    Object.values(entries).filter(value => typeof value === 'number')
  )

  return Object.entries(entries)
    .filter(([name]) => !numericValues.has(Number(name)))
    .map(([name, value]) => toOption(value, labels, name))
}

const isOptionValue = (value: unknown): value is string | number =>
  typeof value === 'string' || typeof value === 'number'

/** The values a schema of literals accepts, when it accepts nothing else. */
const literalValues = (schema: z4.$ZodType): unknown[] => [
  ...(schema._zod.values ?? []),
]

const describeEnum = (base: NodeBase, options: FieldOption[]): EnumNode => ({
  ...base,
  kind: 'enum',
  options,
})

/** The fields of an object, and the keys of the ones that are hidden. */
type Described = Pick<ObjectNode, 'fields' | 'hiddenKeys'>

const describeFields = (
  shape: z4.$ZodShape,
  parentPath: string,
  ancestors: z4.$ZodType[],
  skipKey?: string
): Described => {
  const fields: FieldNode[] = []
  const hiddenKeys: string[] = []

  for (const [key, schema] of Object.entries(shape)) {
    if (key === skipKey) continue

    const chain = unwrapChain(schema)

    // Checked before the type, so hiding also works for unsupported types.
    if (mergeMeta(chain).hidden === true) {
      hiddenKeys.push(key)
      continue
    }

    fields.push(
      describeChain(chain, {
        key,
        path: childPath(parentPath, key),
        labelKey: key,
        ancestors,
      })
    )
  }

  return hiddenKeys.length > 0 ? { fields, hiddenKeys } : { fields }
}

const describeArray = (
  base: NodeBase,
  schema: z4.$ZodArray,
  position: Position
): ArrayNode => {
  const node: ArrayNode = {
    ...base,
    kind: 'array',
    element: describeChain(unwrapChain(schema._zod.def.element), {
      key: '*',
      path: childPath(base.path, '*'),
      // An element has no key of its own, so it borrows the array's label.
      labelKey: position.labelKey,
      ancestors: [...position.ancestors, schema],
    }),
  }

  for (const check of checkDefs(schema)) {
    if (check.check === 'min_length') node.minItems = check.minimum as number
    if (check.check === 'max_length') node.maxItems = check.maximum as number
    if (check.check === 'length_equals') {
      node.minItems = check.length as number
      node.maxItems = check.length as number
    }
  }

  return node
}

const isDiscriminatedUnion = (
  schema: z4.$ZodType
): schema is z4.$ZodDiscriminatedUnion =>
  typeOf(schema) === 'union' &&
  typeof (schema._zod.def as z4.$ZodDiscriminatedUnionDef).discriminator ===
    'string'

const describeUnion = (
  base: NodeBase,
  schema: z4.$ZodDiscriminatedUnion,
  position: Position
): UnionNode => {
  const { discriminator } = schema._zod.def
  const discriminatorPath = childPath(base.path, discriminator)
  const ancestors = [...position.ancestors, schema]
  const discriminatorMeta: FieldMeta[] = []
  const variants: UnionVariant[] = []

  for (const option of schema._zod.def.options) {
    const object = unwrapChain(option).at(-1) as z4.$ZodType

    if (typeOf(object) !== 'object') {
      throw new Error(
        `Unsupported discriminated union at "${base.path}": every option has to be a z.object(), but got "${typeOf(object)}".`
      )
    }

    const { shape } = (object as z4.$ZodObject)._zod.def
    const discriminatorSchema = shape[discriminator] as z4.$ZodType
    const described = describeFields(shape, base.path, ancestors, discriminator)

    discriminatorMeta.push(mergeMeta(unwrapChain(discriminatorSchema)))

    for (const value of discriminatorSchema._zod.values ?? []) {
      if (!['string', 'number', 'boolean'].includes(typeof value)) {
        throw new Error(
          `Unsupported discriminator value ${String(value)} at "${discriminatorPath}": use string, number or boolean literals.`
        )
      }

      variants.push({ value: value as UnionVariant['value'], ...described })
    }
  }

  // Every option can label its own value.
  const optionLabels: Record<string, string> = Object.assign(
    {},
    ...discriminatorMeta.map(meta => meta.optionLabels)
  )
  // The first option that sets a metadata key decides its value.
  const meta: FieldMeta = Object.assign({}, ...discriminatorMeta.reverse())

  if (Object.keys(optionLabels).length > 0) meta.optionLabels = optionLabels

  return {
    ...base,
    kind: 'union',
    discriminator: {
      kind: 'enum',
      key: discriminator,
      path: discriminatorPath,
      label: labelFrom(meta, discriminator),
      // An optional union can be left out by choosing no variant.
      required: base.required,
      nullable: false,
      meta,
      options: variants.map(({ value }) => toOption(value, optionLabels)),
    },
    variants,
  }
}

const describeFile = (base: NodeBase, schema: z4.$ZodType): FileNode => {
  const node: FileNode = { ...base, kind: 'file' }

  for (const check of checkDefs(schema)) {
    if (check.check === 'mime_type') node.accept = check.mime as string[]
    if (check.check === 'min_size') node.minSize = check.minimum as number
    if (check.check === 'max_size') node.maxSize = check.maximum as number
  }

  return node
}

/**
 * Fields of both sides. A key on both sides keeps its first place, and a
 * key that one side hides and the other shows is a field. `skipKey` is the
 * discriminator of a union on the other side, which that union describes.
 */
const mergeFields = (
  first: Described,
  second: Described,
  skipKey?: string
): Described => {
  const keys = new Set(first.fields.map(({ key }) => key))
  const fields = [
    ...first.fields,
    ...second.fields.filter(({ key }) => !keys.has(key)),
  ].filter(({ key }) => key !== skipKey)
  const shown = new Set(fields.map(({ key }) => key))
  const hiddenKeys = [
    ...new Set([...(first.hiddenKeys ?? []), ...(second.hiddenKeys ?? [])]),
  ].filter(key => !shown.has(key) && key !== skipKey)

  return hiddenKeys.length > 0 ? { fields, hiddenKeys } : { fields }
}

/**
 * `a.and(b)`: two objects are one object, and an object with a
 * discriminated union is that union with the fields of the object in every
 * variant. Wrappers on a side are looked through; a `.default()` belongs
 * on the intersection, not on one of its sides.
 */
const describeIntersection = (
  base: NodeBase,
  schema: z4.$ZodIntersection,
  position: Position
): ObjectNode | UnionNode => {
  const inside = { ...position, ancestors: [...position.ancestors, schema] }
  const [left, right] = [schema._zod.def.left, schema._zod.def.right].map(
    side => describeChain(unwrapChain(side), inside)
  ) as [FieldNode, FieldNode]

  if (left.kind === 'object' && right.kind === 'object') {
    return { ...base, kind: 'object', ...mergeFields(left, right) }
  }

  if (left.kind === 'object' && right.kind === 'union') {
    return {
      ...base,
      kind: 'union',
      discriminator: { ...right.discriminator, required: base.required },
      variants: right.variants.map(variant => ({
        value: variant.value,
        ...mergeFields(left, variant, right.discriminator.key),
      })),
    }
  }

  if (left.kind === 'union' && right.kind === 'object') {
    return {
      ...base,
      kind: 'union',
      discriminator: { ...left.discriminator, required: base.required },
      variants: left.variants.map(variant => ({
        value: variant.value,
        ...mergeFields(variant, right, left.discriminator.key),
      })),
    }
  }

  throw new Error(
    `Unsupported intersection at "${position.path}": both sides have to be z.object(), or one of them a z.discriminatedUnion(), but got "${left.kind}" and "${right.kind}". ${HIDE_HINT}`
  )
}

const unsupportedError = (type: string, path: string): Error => {
  const advice =
    type === 'union'
      ? 'Use z.discriminatedUnion() for conditional fields, or a union of string and number literals for a list of options.'
      : 'Supported: string, number, boolean, date, file, enum, literal, object, array, intersection and discriminated union.'

  return new Error(
    `Unsupported Zod type "${type}" at "${path}". ${advice} ${HIDE_HINT}`
  )
}

const describeInner = (chain: z4.$ZodType[], position: Position): FieldNode => {
  const inner = chain.at(-1) as z4.$ZodTypes
  const base = describeBase(chain, position)

  if (position.ancestors.includes(inner)) {
    throw recursiveSchemaError(position.path)
  }

  switch (inner._zod.def.type) {
    case 'string':
      return describeString(base, inner as z4.$ZodString)
    case 'number':
      return describeNumber(base, inner as z4.$ZodNumber)
    case 'boolean':
      return { ...base, kind: 'boolean' }
    case 'date':
      return { ...base, kind: 'date', format: 'date' }
    case 'file':
      return describeFile(base, inner)
    case 'intersection':
      return describeIntersection(base, inner as z4.$ZodIntersection, position)
    case 'enum':
      return describeEnum(
        base,
        enumOptions(
          (inner as z4.$ZodEnum)._zod.def.entries,
          base.meta.optionLabels
        )
      )
    case 'object':
      return {
        ...base,
        kind: 'object',
        ...describeFields((inner as z4.$ZodObject)._zod.def.shape, base.path, [
          ...position.ancestors,
          inner,
        ]),
      }
    case 'array':
      return describeArray(base, inner as z4.$ZodArray, position)
    default: {
      const values = literalValues(inner)

      if (values.length > 0 && values.every(isOptionValue)) {
        return describeEnum(
          base,
          values.map(value => toOption(value, base.meta.optionLabels))
        )
      }

      // `z.literal(true)` is a checkbox that has to be checked.
      if (values.length > 0 && values.every(v => typeof v === 'boolean')) {
        return { ...base, kind: 'boolean' }
      }

      if (isDiscriminatedUnion(inner)) {
        return describeUnion(base, inner, position)
      }

      if (inner._zod.def.type === 'literal') {
        throw new Error(
          `Unsupported literal at "${position.path}": its values have to be all strings and numbers, or all booleans. ${HIDE_HINT}`
        )
      }

      throw unsupportedError(inner._zod.def.type, position.path)
    }
  }
}

/** Describes a field from its wrapper chain (see `unwrapChain`). */
const describeChain = (chain: z4.$ZodType[], position: Position): FieldNode => {
  const node = describeInner(chain, position)
  const withDefault = chain.find(
    schema => typeOf(schema) === 'default' || typeOf(schema) === 'prefault'
  ) as z4.$ZodDefault | undefined

  if (withDefault) {
    // Read from Zod every time: a default given as a function
    // (`.default(() => new Date())`) returns a new value on every call.
    Object.defineProperty(node, 'defaultValue', {
      enumerable: true,
      configurable: true,
      get: (): unknown => withDefault._zod.def.defaultValue,
      // Assigning a value replaces the getter, as on a plain object.
      set(value: unknown) {
        Object.defineProperty(node, 'defaultValue', {
          enumerable: true,
          configurable: true,
          writable: true,
          value,
        })
      },
    })
  }

  return node
}

/**
 * Describes a Zod 4 schema as a tree of field nodes: what to render for each
 * key, with its label, constraints, default value and metadata. Use it to
 * build a form, a table or any other UI from a schema.
 *
 * The schema has to be a `z.object()` (the result has `fields`) or a
 * `z.discriminatedUnion()` (the result has `discriminator` and `variants`);
 * an intersection of those (`a.and(b)`) is described as one of the two.
 * Configure fields with
 * `.meta({ label, description, placeholder, hidden, optionLabels })`.
 *
 * @throws If a field has a type that cannot be described. The message names
 * the path of the field. Add `.meta({ hidden: true })` to skip such a field.
 *
 * @example
 * const schema = z.object({
 *   email: z.email().meta({ label: 'E-mail' }),
 *   role: z.enum(['admin', 'user']).default('user'),
 * })
 *
 * describeSchema(schema).fields
 * // [
 * //   { kind: 'string', format: 'email', key: 'email', path: 'email',
 * //     label: 'E-mail', required: true, nullable: false,
 * //     meta: { label: 'E-mail' } },
 * //   { kind: 'enum', key: 'role', path: 'role', label: 'Role',
 * //     required: false, nullable: false, defaultValue: 'user', meta: {},
 * //     options: [{ label: 'Admin', value: 'admin' },
 * //               { label: 'User', value: 'user' }] },
 * // ]
 *
 * @example
 * // Conditional fields: only the fields of the selected variant apply.
 * const contact = z.discriminatedUnion('kind', [
 *   z.object({ kind: z.literal('email'), address: z.email() }),
 *   z.object({ kind: z.literal('phone'), number: z.e164() }),
 * ])
 *
 * const { discriminator, variants } = describeSchema(contact)
 * // discriminator.options: [{ label: 'Email', value: 'email' }, ...]
 * // variants: [{ value: 'email', fields: [...] }, { value: 'phone', ... }]
 */
function describeSchema(schema: z4.$ZodObject): ObjectNode
function describeSchema(schema: z4.$ZodDiscriminatedUnion): UnionNode
function describeSchema(schema: z4.$ZodType): ObjectNode | UnionNode
function describeSchema(schema: z4.$ZodType): ObjectNode | UnionNode {
  const chain = unwrapChain(schema)
  const inner = chain.at(-1) as z4.$ZodType

  if (
    typeOf(inner) !== 'object' &&
    typeOf(inner) !== 'intersection' &&
    !isDiscriminatedUnion(inner)
  ) {
    throw new Error(
      `describeSchema expects a z.object() or z.discriminatedUnion() schema, but got "${typeOf(inner)}".`
    )
  }

  return describeChain(chain, {
    key: '',
    path: '',
    labelKey: '',
    ancestors: [],
  }) as ObjectNode | UnionNode
}

export { describeSchema }
