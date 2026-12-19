/**
 * Form state helpers shared by the React, Vue and Svelte examples. Nothing
 * here depends on a framework.
 *
 * The state of a form is a plain nested object. Inputs keep the text the
 * user typed, so a number field holds `'1.'` while it is being edited;
 * `parseValues` converts the state to what the schema expects on submit.
 * A field is addressed by its dot path (`'tags.0.name'`).
 */
import type { ZodError } from 'zod'
import type { FieldNode, LeafNode, UnionNode } from 'zod-to-fields'

/** What a field component needs from the form that contains it. */
type Form = {
  /** State of the whole form, see `initialValue`. */
  state: unknown
  /** Validation messages by dot path, see `toErrors`. */
  errors: Record<string, string>
  setValue: (path: string, value: unknown) => void
}

type InputNode = Extract<LeafNode, { kind: 'string' | 'number' | 'date' }>

/** `joinPath('tags', 0)` is `'tags.0'`; the root path is `''`. */
const joinPath = (parent: string, key: string | number): string =>
  parent ? `${parent}.${key}` : String(key)

const getAt = (values: unknown, path: string): unknown => {
  let current = values

  for (const key of path ? path.split('.') : []) {
    current = (current as Record<string, unknown> | undefined)?.[key]
  }

  return current
}

/** Returns a copy of `values` with `value` at `path`. */
const setAt = (values: unknown, path: string, value: unknown): unknown => {
  if (!path) return value

  const [key = '', ...rest] = path.split('.')
  const child = setAt(
    (values as Record<string, unknown> | undefined)?.[key],
    rest.join('.'),
    value
  )

  if (Array.isArray(values)) {
    const copy = [...values]
    copy[Number(key)] = child

    return copy
  }

  return { ...(values as object), [key]: child }
}

/** The `type` attribute of the `<input>` for a string, number or date. */
const inputType = (node: InputNode): string => {
  if (node.kind === 'number') return 'number'
  if (node.kind === 'date') {
    return node.format === 'iso-datetime' ? 'datetime-local' : 'date'
  }

  return node.format === 'email' || node.format === 'url' ? node.format : 'text'
}

/** The text an `<input>` shows for a value of the schema. */
const toText = (node: InputNode, value: unknown): string => {
  if (value === undefined || value === null) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (node.kind === 'date' && node.format === 'iso-datetime') {
    // `datetime-local` wants local time without a zone: 2026-01-02T03:04.
    const date = new Date(String(value))
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)

    return local.toISOString().slice(0, 16)
  }

  return String(value)
}

/** The value of the schema for the text of an `<input>`. */
const fromText = (node: InputNode, text: string): unknown => {
  // An empty input means "no value", which is what optional fields expect.
  if (text === '') return node.nullable ? null : undefined
  if (node.kind === 'number') return Number(text)
  if (node.kind === 'date' && node.format === 'date') return new Date(text)
  if (node.kind === 'date' && node.format === 'iso-datetime') {
    return new Date(text).toISOString()
  }

  return text
}

const initialFields = (fields: FieldNode[]): Record<string, unknown> =>
  Object.fromEntries(fields.map(field => [field.key, initialValue(field)]))

/** The state of a union when the variant for `selected` is active. */
const variantValue = (
  node: UnionNode,
  selected: unknown
): Record<string, unknown> => {
  const variant = node.variants.find(({ value }) => value === selected)

  return {
    [node.discriminator.key]: selected,
    ...initialFields(variant?.fields ?? []),
  }
}

/** The state a field starts with. Call it with the root node for a form. */
const initialValue = (node: FieldNode): unknown => {
  switch (node.kind) {
    case 'object':
      return initialFields(node.fields)
    case 'union':
      return variantValue(node, initialValue(node.discriminator))
    case 'array':
      return []
    case 'boolean':
      return node.defaultValue ?? false
    case 'enum':
      // A required select always shows an option, so the state has to match.
      return (
        node.defaultValue ??
        (node.required ? node.options[0]?.value : undefined)
      )
    default:
      return toText(node, node.defaultValue)
  }
}

const parseFields = (
  fields: FieldNode[],
  state: unknown
): Record<string, unknown> =>
  Object.fromEntries(
    fields.map(field => [
      field.key,
      parseValues(field, (state as Record<string, unknown>)?.[field.key]),
    ])
  )

/** Converts form state into the values to validate with the schema. */
const parseValues = (node: FieldNode, state: unknown): unknown => {
  switch (node.kind) {
    case 'object':
      return parseFields(node.fields, state)
    case 'union': {
      const { key } = node.discriminator
      const selected = (state as Record<string, unknown>)?.[key]
      const variant = node.variants.find(({ value }) => value === selected)

      return { [key]: selected, ...parseFields(variant?.fields ?? [], state) }
    }
    case 'array':
      return ((state as unknown[] | undefined) ?? []).map(item =>
        parseValues(node.element, item)
      )
    case 'boolean':
      return state
    case 'enum':
      return state === undefined && node.nullable ? null : state
    default:
      return fromText(node, String(state ?? ''))
  }
}

/** The first message of every invalid field, keyed by its dot path. */
const toErrors = (error: ZodError): Record<string, string> => {
  const errors: Record<string, string> = {}

  for (const issue of error.issues) {
    errors[issue.path.join('.')] ??= issue.message
  }

  return errors
}

export type { Form }
export {
  getAt,
  initialValue,
  inputType,
  joinPath,
  parseValues,
  setAt,
  toErrors,
  variantValue,
}
