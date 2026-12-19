import type * as z4 from 'zod/v4/core'

import { describeSchema } from '@/describe/describeSchema'
import type {
  EnumNode,
  FieldNode,
  ObjectNode,
  UnionNode,
} from '@/describe/types'
import { toText } from '@/form/text'

const roots = new WeakMap<z4.$ZodType, ObjectNode | UnionNode>()

/** `describeSchema`, remembered per schema instance. */
const rootOf = (schema: z4.$ZodType): ObjectNode | UnionNode => {
  let root = roots.get(schema)

  if (!root) {
    root = describeSchema(schema)
    roots.set(schema, root)
  }

  return root
}

const isSchema = (target: z4.$ZodType | FieldNode): target is z4.$ZodType =>
  '_zod' in target

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A file that was chosen. An empty file input posts a file with no name. */
const isFile = (value: unknown): boolean =>
  typeof Blob === 'function' &&
  value instanceof Blob &&
  !(value.size === 0 && (value as { name?: string }).name === '')

/** An object written as `{ ... }`, not a `Date` or a `File`. */
const isPlain = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))

/** The same values, whatever the order of keys. Dates compare by time. */
const isSame = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()

  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => isSame(item, b[i]))
  }

  if (!isPlain(a) || !isPlain(b)) return false

  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(key =>
    isSame(a[key], b[key])
  )
}

/** The last default read from each node, and the nodes it changed for. */
const lastDefaults = new WeakMap<FieldNode, unknown>()
const computedDefaults = new WeakSet<FieldNode>()

/**
 * The default of a node. Remembers what it was last time: a default that
 * changes between reads is computed (`.default(() => crypto.randomUUID())`,
 * `.default(() => new Date())`), which `hasComputedDefault` reports.
 */
const readDefault = (node: FieldNode): unknown => {
  const value = node.defaultValue

  if (lastDefaults.has(node) && !isSame(lastDefaults.get(node), value)) {
    computedDefaults.add(node)
  }

  lastDefaults.set(node, value)

  return value
}

/**
 * Whether the default of a node is computed anew for every form. Then
 * nobody can tell whether a value in the form is still "the default".
 */
const hasComputedDefault = (node: FieldNode): boolean => {
  if (!('defaultValue' in node)) return false

  // Two reads catch a counter or a random id; a default that follows the
  // clock was caught when the form was built some time ago.
  readDefault(node)
  readDefault(node)

  return computedDefaults.has(node)
}

/** The fields of an object or of a union variant. */
type Group = Pick<ObjectNode, 'fields' | 'hiddenKeys'>

/**
 * The option of an enum for a value of the form state. A `<select>` and a
 * radio input write the text of the value, so `'2'` selects the number 2.
 */
const optionValue = (node: EnumNode, state: unknown): unknown => {
  const values = node.options.map(option => option.value)

  if (values.includes(state as never)) return state
  if (typeof state !== 'string') return state ?? undefined
  if (state === '') return undefined

  const match = values.find(value => String(value) === state)

  return match === undefined ? state : match
}

const fieldsState = (
  group: Group,
  values: unknown
): Record<string, unknown> => {
  const record = isRecord(values) ? values : {}
  const state: Record<string, unknown> = {}

  // Hidden fields have no control. Their values travel with the state, so
  // that they are still there when the form is submitted.
  for (const key of group.hiddenKeys ?? []) {
    if (record[key] !== undefined) state[key] = record[key]
  }

  for (const field of group.fields) {
    state[field.key] = toState(field, record[field.key])
  }

  return state
}

const toState = (node: FieldNode, given: unknown): unknown => {
  // Only a missing value gets the default: `null` was chosen on purpose.
  const value = given === undefined ? readDefault(node) : given

  switch (node.kind) {
    case 'object':
      return fieldsState(node, value)
    case 'union': {
      const { discriminator, variants } = node
      const record = isRecord(value) ? value : {}
      const selected = toState(discriminator, record[discriminator.key])
      const variant = variants.find(({ value }) => value === selected)

      return {
        [discriminator.key]: selected,
        ...fieldsState(variant ?? { fields: [] }, record),
      }
    }
    case 'array':
      return Array.isArray(value)
        ? value.map(item => toState(node.element, item))
        : []
    case 'boolean':
      return value === true
    case 'file':
      return isFile(value) ? value : undefined
    case 'enum': {
      if (value !== undefined && value !== null) return optionValue(node, value)
      if (!node.required) return undefined

      // A required <select> always shows an option, so the state starts on
      // the first one. A yes/no choice starts on "no", like a checkbox.
      const values = node.options.map(option => option.value)

      return values.includes(false) && values.every(v => typeof v === 'boolean')
        ? false
        : values[0]
    }
    default:
      return toText(node, value)
  }
}

/**
 * Builds the state of a form: the values to put in its controls.
 *
 * Text, number and date fields hold the text of their `<input>` (`''` when
 * empty, `'30'` for the number 30), booleans hold `true` or `false`, enums
 * hold the value of the selected option, files hold the `File` or
 * `undefined`, and objects, arrays and unions nest. Pass the result of editing this state to `parseFormValues`.
 *
 * - Without `values`, every field starts from its `.default()` or empty.
 * - With `values` (for example a record being edited), those are used and
 *   anything missing starts as above.
 * - With a node from `describeSchema` in place of the schema, it builds
 *   the state of that part only: a new array row from `array.element`, or a
 *   union after its variant changed from `formValues(union, { type })`.
 *
 * @example
 * const schema = z.object({
 *   email: z.email(),
 *   age: z.number().optional(),
 *   role: z.enum(['admin', 'user']).default('user'),
 * })
 *
 * formValues(schema)
 * // { email: '', age: '', role: 'user' }
 *
 * formValues(schema, { email: 'jane@example.com', age: 30 })
 * // { email: 'jane@example.com', age: '30', role: 'user' }
 */
function formValues(
  schema: z4.$ZodType,
  values?: unknown
): Record<string, unknown>
function formValues(node: FieldNode, values?: unknown): unknown
function formValues(
  target: z4.$ZodType | FieldNode,
  values?: unknown
): unknown {
  return toState(isSchema(target) ? rootOf(target) : target, values)
}

export type { Group }
export {
  formValues,
  hasComputedDefault,
  isFile,
  isPlain,
  isRecord,
  isSame,
  optionValue,
  rootOf,
  toState,
}
