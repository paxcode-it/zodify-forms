import { type FieldValues, type Resolver, set } from 'react-hook-form'
import type * as z4 from 'zod/v4/core'
import { type FieldNode, parseFormValuesAsync } from 'zod-to-fields'

import { locate } from '@/paths'

/** A message that the form shows for a field that is not on screen. */
type Orphan = {
  /** The text kept by React Hook Form: `"<label>: <message>"`. */
  text: string
  label: string
  message: string
  /** Path of the field in the schema, with `*` for array items. */
  path: string
}

/** What decides where a message is shown. */
type Placement = {
  root: FieldNode
  /** Paths that are on screen right now, with how many views show each. */
  shown: Map<string, number>
  /**
   * Set when the message of the form is that of a field off screen, so the
   * label and the message can still be translated one by one.
   */
  orphan: { current?: Orphan | undefined }
}

type Source = Placement & {
  schema: z4.$ZodType
  requiredMessage?: string | undefined
}

const CONTAINERS = new Set(['object', 'union', 'array'])

/**
 * Where React Hook Form has to keep each message: by field path, under
 * `root` for the form as a whole, and under `<path>.root` for a group or an
 * array as a whole, which leaves room for the messages of the fields inside
 * it.
 *
 * A message for a field that is not on screen (a hidden field, or one the
 * form does not render) goes to the form as a whole with the name of the
 * field, so a form never refuses to submit without saying why.
 *
 * @param errors Messages by dot path, with `''` for the form as a whole.
 */
const placeMessages = (
  { root, shown, orphan: orphanOfForm }: Placement,
  errors: Record<string, unknown>
): Array<[target: string, message: string]> => {
  const placed: Array<[string, string]> = []
  let formMessage: string | undefined
  let orphan: Orphan | undefined

  for (const [path, message] of Object.entries(errors)) {
    if (typeof message !== 'string') continue

    if (path === '') {
      formMessage = message
      continue
    }

    const node = locate(root, path).found?.node

    if (!shown.has(path)) {
      const label = node?.label ?? path

      orphan ??= {
        text: `${label}: ${message}`,
        label,
        message,
        path: node?.path ?? path,
      }
      continue
    }

    placed.push([
      node && CONTAINERS.has(node.kind) ? `${path}.root` : path,
      message,
    ])
  }

  orphanOfForm.current = formMessage === undefined ? orphan : undefined
  formMessage ??= orphan?.text

  if (formMessage !== undefined) placed.push(['root', formMessage])

  return placed
}

/**
 * A React Hook Form resolver that converts the form state and validates it
 * with the schema, async checks included. See `placeMessages` for where the
 * messages go.
 */
const createResolver =
  (source: Source): Resolver<FieldValues> =>
  async state => {
    const { requiredMessage } = source
    const result = await parseFormValuesAsync(
      source.schema,
      state,
      requiredMessage === undefined ? {} : { requiredMessage }
    )

    if (result.success) {
      return { values: result.data as FieldValues, errors: {} }
    }

    const errors: FieldValues = {}

    for (const [target, message] of placeMessages(source, result.errors)) {
      set(errors, target, { type: 'schema', message })
    }

    return { values: {}, errors }
  }

export type { Orphan, Placement }
export { createResolver, placeMessages }
