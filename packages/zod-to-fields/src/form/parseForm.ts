import type * as z4 from 'zod/v4/core'
import { safeParse } from 'zod/v4/core'

import type { EnumNode, FieldNode } from '@/describe/types'
import { isRecord, rootOf } from '@/form/formValues'
import { fromText } from '@/form/text'

/** What `parseFormValues` and `parseFormData` return. */
type FormResult<Output> =
  | { success: true; data: Output }
  | {
      success: false
      /**
       * The first message of every invalid field, keyed by its dot path
       * (`'email'`, `'tags.0.name'`). Issues of the form as a whole, for
       * example from `.refine()` on the root, are under `''`.
       */
      errors: Record<string, string>
      /** Every issue reported by Zod. */
      issues: z4.$ZodIssue[]
    }

/** Options of `parseFormValues` and `parseFormData`. */
interface ParseFormOptions {
  /**
   * Message for a required field that was left empty. Default: `'Required'`.
   * A message set on the schema (`z.string({ error: '...' })`) wins.
   */
  requiredMessage?: string
}

/** The parts of `FormData` and `URLSearchParams` that `parseFormData` uses. */
interface FormDataLike {
  get(name: string): unknown
  getAll(name: string): unknown[]
  keys(): Iterable<string>
}

const childPath = (parent: string, key: string | number): string =>
  parent ? `${parent}.${key}` : String(key)

/** Nothing was filled in: unset, unchecked, or made only of such values. */
const isBlank = (value: unknown): boolean => {
  if (value === undefined || value === null || value === false) return true
  if (Array.isArray(value)) return value.length === 0
  if (isRecord(value)) return Object.values(value).every(isBlank)

  return false
}

const fieldsFromState = (
  fields: FieldNode[],
  state: unknown
): Record<string, unknown> => {
  const record = isRecord(state) ? state : {}

  return Object.fromEntries(
    fields.map(field => [field.key, fromState(field, record[field.key])])
  )
}

/** Converts form state (see `formValues`) into the values to validate. */
const fromState = (node: FieldNode, state: unknown): unknown => {
  const empty = node.nullable ? null : undefined

  switch (node.kind) {
    case 'object': {
      const value = fieldsFromState(node.fields, state)

      // An optional group that was left untouched is "no value", not an
      // object with missing fields.
      return !node.required && isBlank(value) ? empty : value
    }
    case 'union': {
      const { key } = node.discriminator
      const selected = isRecord(state) ? state[key] : undefined
      const variant = node.variants.find(({ value }) => value === selected)

      return {
        [key]: selected,
        ...fieldsFromState(variant?.fields ?? [], state),
      }
    }
    case 'array':
      return Array.isArray(state)
        ? state.map(item => fromState(node.element, item))
        : []
    case 'boolean':
      return state === true
    case 'enum':
      return state ?? empty
    default:
      if (state === undefined || state === null) return empty

      // Inputs write text. A custom control (a slider, a date picker) may
      // write the value itself, which is passed on as it is.
      return typeof state === 'string' ? fromText(node, state) : state
  }
}

const NOT_CHECKED = new Set(['false', '0', 'off'])

/** The option whose value is written as `text`, or the text when none is. */
const optionFor = (node: EnumNode, text: unknown): unknown => {
  if (typeof text !== 'string' || text === '') return undefined

  const option = node.options.find(({ value }) => String(value) === text)

  return option ? option.value : text
}

/** State of a field that has a single entry in the submitted data. */
const entryState = (node: FieldNode, entry: unknown): unknown => {
  if (node.kind === 'boolean') {
    // An unchecked checkbox is not submitted at all.
    return (
      entry !== null && entry !== undefined && !NOT_CHECKED.has(String(entry))
    )
  }

  if (node.kind === 'enum') return optionFor(node, entry)

  // Files and missing entries have no text.
  return typeof entry === 'string' ? entry : ''
}

/** Indexes used below `path`, such as 0 and 2 for `tags.0.name`, `tags.2`. */
const rowIndexes = (data: FormDataLike, path: string): number[] => {
  const prefix = `${path}.`
  const indexes = new Set<number>()

  for (const name of data.keys()) {
    if (!name.startsWith(prefix)) continue

    const index = name.slice(prefix.length).split('.')[0] ?? ''

    if (/^\d+$/.test(index)) indexes.add(Number(index))
  }

  return [...indexes].sort((a, b) => a - b)
}

/** Reads submitted data into form state (see `formValues`). */
const readState = (
  node: FieldNode,
  data: FormDataLike,
  path: string
): unknown => {
  const readFields = (fields: FieldNode[]): Record<string, unknown> =>
    Object.fromEntries(
      fields.map(field => [
        field.key,
        readState(field, data, childPath(path, field.key)),
      ])
    )

  switch (node.kind) {
    case 'object':
      return readFields(node.fields)
    case 'union': {
      const { discriminator, variants } = node
      const selected = entryState(
        discriminator,
        data.get(childPath(path, discriminator.key))
      )
      const variant = variants.find(({ value }) => value === selected)

      return {
        [discriminator.key]: selected,
        ...readFields(variant?.fields ?? []),
      }
    }
    case 'array': {
      // Checkbox groups and multi-selects repeat the name of the array.
      const repeated = data.getAll(path)

      if (repeated.length > 0) {
        return repeated.map(entry => entryState(node.element, entry))
      }

      return rowIndexes(data, path).map(index =>
        readState(node.element, data, childPath(path, index))
      )
    }
    default:
      return entryState(node, data.get(path))
  }
}

const validate = <Schema extends z4.$ZodType>(
  schema: Schema,
  state: unknown,
  { requiredMessage = 'Required' }: ParseFormOptions = {}
): FormResult<z4.output<Schema>> => {
  const result = safeParse(schema, fromState(rootOf(schema), state), {
    // Zod describes a missing value as "expected string, received
    // undefined", which is not what a person filling in a form should read.
    error: issue => (issue.input === undefined ? requiredMessage : undefined),
  })

  if (result.success) return { success: true, data: result.data }

  const errors: Record<string, string> = {}

  for (const issue of result.error.issues) {
    errors[issue.path.map(String).join('.')] ??= issue.message
  }

  return { success: false, errors, issues: result.error.issues }
}

/**
 * Validates the state of a form (see `formValues`) with its schema.
 *
 * The text of inputs is converted first: `'30'` becomes the number 30 for a
 * number field, and an empty input becomes `undefined` (or `null` for a
 * nullable field), so optional fields can be left blank.
 *
 * @returns `{ success: true, data }` with the output of the schema, or
 * `{ success: false, errors, issues }` where `errors` maps the dot path of
 * each invalid field to its first message. A required field that was left
 * empty gets `options.requiredMessage` (default `'Required'`).
 *
 * @example
 * const schema = z.object({ email: z.email(), age: z.number().optional() })
 *
 * parseFormValues(schema, { email: 'jane@example.com', age: '30' })
 * // { success: true, data: { email: 'jane@example.com', age: 30 } }
 *
 * parseFormValues(schema, { email: 'nope', age: '' })
 * // { success: false, errors: { email: 'Invalid email address' }, issues: [...] }
 */
const parseFormValues = <Schema extends z4.$ZodType>(
  schema: Schema,
  state: unknown,
  options?: ParseFormOptions
): FormResult<z4.output<Schema>> => validate(schema, state, options)

/**
 * Validates a submitted form (`FormData` or `URLSearchParams`) with its
 * schema, for example in a server action or a route handler.
 *
 * Controls are found by name: the dot path of the field (`email`,
 * `address.city`), with the row index for arrays (`tags.0.name`). A checkbox
 * that is not in the data is `false`. Options are matched by the text of
 * their value, so `<option value="2">` gives the number 2 for a numeric enum.
 * An array of plain values can also repeat one name (`sizes=s&sizes=l`).
 *
 * @returns The same result as `parseFormValues`.
 *
 * @example
 * const schema = z.object({ email: z.email(), agree: z.boolean() })
 *
 * async function action(formData: FormData) {
 *   const result = parseFormData(schema, formData)
 *
 *   if (!result.success) return { errors: result.errors }
 *
 *   await save(result.data) // { email: string; agree: boolean }
 * }
 */
const parseFormData = <Schema extends z4.$ZodType>(
  schema: Schema,
  data: FormDataLike,
  options?: ParseFormOptions
): FormResult<z4.output<Schema>> =>
  validate(schema, readState(rootOf(schema), data, ''), options)

export type { FormDataLike, FormResult, ParseFormOptions }
export { parseFormData, parseFormValues }
