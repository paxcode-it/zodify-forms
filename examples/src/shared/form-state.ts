/**
 * Small helpers shared by the React, Vue and Svelte examples. Nothing here
 * depends on a framework.
 *
 * The state of a form comes from `formValues` in `zod-to-fields`: a plain
 * nested object in which a field is addressed by its dot path
 * (`'tags.0.name'`). These helpers read and write that object.
 */
import type { LeafNode } from 'zod-to-fields'

/** What a field component needs from the form that contains it. */
type Form = {
  /** State of the whole form, from `formValues`. */
  state: unknown
  /** Validation messages by dot path, from `parseFormValues`. */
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

export type { Form }
export { getAt, inputType, joinPath, setAt }
