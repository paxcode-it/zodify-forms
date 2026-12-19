import type * as z4 from 'zod/v4/core'
import { $ZodAsyncError, safeParse, safeParseAsync } from 'zod/v4/core'

import type { EnumNode, FieldNode } from '@/describe/types'
import {
  type Group,
  isFile,
  isRecord,
  optionValue,
  rootOf,
  toState,
} from '@/form/formValues'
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

/** An object written as `{ ... }`, not a `Date` or a `File`. */
const isPlain = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))

/** Nothing was filled in: unset, unchecked, or made only of such values. */
const isBlank = (value: unknown): boolean => {
  if (value === undefined || value === null || value === false) return true
  if (Array.isArray(value)) return value.length === 0
  if (isPlain(value)) return Object.values(value).every(isBlank)

  return false
}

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

const fieldsFromState = (
  group: Group,
  state: unknown
): Record<string, unknown> => {
  const record = isRecord(state) ? state : {}
  const values: Record<string, unknown> = {}

  for (const key of group.hiddenKeys ?? []) {
    if (record[key] !== undefined) values[key] = record[key]
  }

  for (const field of group.fields) {
    values[field.key] = fromState(field, record[field.key])
  }

  return values
}

/** Converts form state (see `formValues`) into the values to validate. */
const fromState = (node: FieldNode, state: unknown): unknown => {
  const empty = node.nullable ? null : undefined

  switch (node.kind) {
    case 'object': {
      const value = fieldsFromState(node, state)

      if (node.required || isBlank(value)) return node.required ? value : empty

      // An optional group that was left untouched is "no value", not an
      // object with missing fields. Untouched means empty, or still as
      // `formValues` made it: on its defaults and first options.
      const untouched = fieldsFromState(
        node,
        toState({ ...node, defaultValue: undefined }, undefined)
      )

      return isSame(value, untouched) ? empty : value
    }
    case 'union': {
      const { discriminator, variants } = node
      const selected = optionValue(
        discriminator,
        isRecord(state) ? state[discriminator.key] : undefined
      )

      // No variant was chosen, which an optional union allows.
      if (selected === undefined && !node.required) return empty

      const variant = variants.find(({ value }) => value === selected)

      return {
        [discriminator.key]: selected,
        ...fieldsFromState(variant ?? { fields: [] }, state),
      }
    }
    case 'array':
      return Array.isArray(state)
        ? state.map(item => fromState(node.element, item))
        : []
    case 'boolean':
      return state === true
    case 'file':
      return isFile(state) ? state : empty
    case 'enum':
      return optionValue(node, state) ?? empty
    default:
      if (state === undefined || state === null) return empty

      // Inputs write text. A custom control (a slider, a date picker) may
      // write the value itself, which is passed on as it is.
      return typeof state === 'string' ? fromText(node, state) : state
  }
}

const NOT_CHECKED = new Set(['', 'false', '0', 'off'])

/**
 * Whether a checkbox was checked. An unchecked checkbox is not submitted at
 * all, and a hidden input with the same name in front of it (`value="false"`)
 * is a common way to submit it anyway, so any checked entry counts.
 */
const isChecked = (entries: unknown[]): boolean =>
  entries.some(entry => !NOT_CHECKED.has(String(entry)))

const isYesNo = (node: EnumNode): boolean =>
  node.options.every(({ value }) => typeof value === 'boolean')

/** State of a field from the entries submitted under its name. */
const entryState = (node: FieldNode, entries: unknown[]): unknown => {
  if (node.kind === 'boolean') return isChecked(entries)

  const entry = entries[0]

  if (node.kind === 'file') return isFile(entry) ? entry : undefined

  if (node.kind === 'enum') {
    // A yes/no choice can be a checkbox as well as a pair of radio inputs.
    if (isYesNo(node) && (node.required || entries.length > 0)) {
      return isChecked(entries)
    }

    return optionValue(node, typeof entry === 'string' ? entry : undefined)
  }

  // A file posted for a text field and a missing entry have no text.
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

/**
 * The posted indexes of the rows of every array, by the path of the array
 * in the state. Rows posted as `tags.0` and `tags.2` are items 0 and 1 of
 * the state; this is how a message for item 1 finds `tags.2` again.
 */
type PostedIndexes = Map<string, number[]>

/** The posted path for a path in the state. */
const postedPath = (path: string, posted: PostedIndexes): string => {
  let inState = ''
  let inData = ''

  for (const segment of path.split('.')) {
    const index = posted.get(inState)?.[Number(segment)]

    inState = childPath(inState, segment)
    inData = childPath(inData, index ?? segment)
  }

  return inData
}

/** Reads submitted data into form state (see `formValues`). */
const readState = (
  node: FieldNode,
  data: FormDataLike,
  path: string,
  posted: PostedIndexes,
  /** The path the value gets in the state; rows are numbered from 0 there. */
  statePath: string = path
): unknown => {
  const readFields = (group: Group): Record<string, unknown> => {
    const state: Record<string, unknown> = {}

    // Posted as `<input type="hidden">`, so only text arrives.
    for (const key of group.hiddenKeys ?? []) {
      const entry = data.get(childPath(path, key))

      if (typeof entry === 'string') state[key] = entry
    }

    for (const field of group.fields) {
      state[field.key] = readState(
        field,
        data,
        childPath(path, field.key),
        posted,
        childPath(statePath, field.key)
      )
    }

    return state
  }

  switch (node.kind) {
    case 'object':
      return readFields(node)
    case 'union': {
      const { discriminator, variants } = node
      const selected = entryState(
        discriminator,
        data.getAll(childPath(path, discriminator.key))
      )
      const variant = variants.find(({ value }) => value === selected)

      return {
        [discriminator.key]: selected,
        ...readFields(variant ?? { fields: [] }),
      }
    }
    case 'array': {
      // Checkbox groups and multi-selects repeat the name of the array.
      const repeated = data.getAll(path)

      if (repeated.length > 0) {
        return repeated
          .map(entry => entryState(node.element, [entry]))
          .filter(item => node.element.kind !== 'file' || item !== undefined)
      }

      const indexes = rowIndexes(data, path)

      posted.set(statePath, indexes)

      return indexes.map((index, position) =>
        readState(
          node.element,
          data,
          childPath(path, index),
          posted,
          childPath(statePath, position)
        )
      )
    }
    default:
      return entryState(node, data.getAll(path))
  }
}

/** The value to validate, and the options for Zod. */
const prepare = (
  schema: z4.$ZodType,
  state: unknown,
  { requiredMessage = 'Required' }: ParseFormOptions = {}
): [unknown, z4.ParseContext<z4.$ZodIssue>] => {
  // The form as a whole is always there, even for `schema.optional()`.
  const root = { ...rootOf(schema), required: true }

  return [
    fromState(root, state),
    {
      // Zod describes a missing value as "expected string, received
      // undefined", which is not what a person filling in a form should read.
      error: issue => (issue.input === undefined ? requiredMessage : undefined),
    },
  ]
}

const toResult = <Output>(
  result: z4.util.SafeParseResult<Output>,
  posted?: PostedIndexes
): FormResult<Output> => {
  if (result.success) return { success: true, data: result.data }

  const errors: Record<string, string> = {}

  for (const issue of result.error.issues) {
    const path = issue.path.map(String).join('.')

    errors[posted ? postedPath(path, posted) : path] ??= issue.message
  }

  return { success: false, errors, issues: result.error.issues }
}

const validate = <Schema extends z4.$ZodType>(
  schema: Schema,
  state: unknown,
  options: ParseFormOptions | undefined,
  /** Name of the public function, for the message below. */
  caller: string,
  posted?: PostedIndexes
): FormResult<z4.output<Schema>> => {
  try {
    return toResult(
      safeParse(schema, ...prepare(schema, state, options)),
      posted
    )
  } catch (error) {
    if (!(error instanceof $ZodAsyncError)) throw error

    throw new Error(
      `The schema has async checks, which ${caller}() cannot run. Use ${caller}Async() and await its result.`
    )
  }
}

const validateAsync = async <Schema extends z4.$ZodType>(
  schema: Schema,
  state: unknown,
  options: ParseFormOptions | undefined,
  posted?: PostedIndexes
): Promise<FormResult<z4.output<Schema>>> =>
  toResult(
    await safeParseAsync(schema, ...prepare(schema, state, options)),
    posted
  )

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
): FormResult<z4.output<Schema>> =>
  validate(schema, state, options, 'parseFormValues')

/**
 * `parseFormValues` for a schema with async checks, such as a `.refine()`
 * that asks a server whether an e-mail is taken. Returns a promise of the
 * same result.
 *
 * @example
 * const schema = z.object({
 *   email: z.email().refine(async email => !(await isTaken(email)), {
 *     error: 'Already registered',
 *   }),
 * })
 *
 * const result = await parseFormValuesAsync(schema, state)
 * // { success: false, errors: { email: 'Already registered' }, issues: [...] }
 */
const parseFormValuesAsync = <Schema extends z4.$ZodType>(
  schema: Schema,
  state: unknown,
  options?: ParseFormOptions
): Promise<FormResult<z4.output<Schema>>> =>
  validateAsync(schema, state, options)

/**
 * Validates a submitted form (`FormData` or `URLSearchParams`) with its
 * schema, for example in a server action or a route handler.
 *
 * Controls are found by name: the dot path of the field (`email`,
 * `address.city`), with the row index for arrays (`tags.0.name`). Row
 * indexes may have gaps (`tags.0`, `tags.2`): the rows are read in order,
 * and their messages are reported under the posted index. A checkbox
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
): FormResult<z4.output<Schema>> => {
  const posted: PostedIndexes = new Map()
  const state = readState(rootOf(schema), data, '', posted)

  return validate(schema, state, options, 'parseFormData', posted)
}

/**
 * `parseFormData` for a schema with async checks. Returns a promise of the
 * same result.
 *
 * @example
 * async function action(formData: FormData) {
 *   const result = await parseFormDataAsync(schema, formData)
 *
 *   if (!result.success) return { errors: result.errors }
 *
 *   await save(result.data)
 * }
 */
const parseFormDataAsync = <Schema extends z4.$ZodType>(
  schema: Schema,
  data: FormDataLike,
  options?: ParseFormOptions
): Promise<FormResult<z4.output<Schema>>> => {
  const posted: PostedIndexes = new Map()
  const state = readState(rootOf(schema), data, '', posted)

  return validateAsync(schema, state, options, posted)
}

export type { FormDataLike, FormResult, ParseFormOptions }
export {
  parseFormData,
  parseFormDataAsync,
  parseFormValues,
  parseFormValuesAsync,
}
