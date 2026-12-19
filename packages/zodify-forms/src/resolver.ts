import { type FieldValues, type Resolver, set } from 'react-hook-form'
import type * as z4 from 'zod/v4/core'
import { type FieldNode, parseFormValues } from 'zod-to-fields'

import { locate } from '@/paths'

type Source = {
  schema: z4.$ZodType
  root: FieldNode
  requiredMessage?: string | undefined
  /** Paths that are on screen right now, with how many views show each. */
  shown: Map<string, number>
}

const CONTAINERS = new Set(['object', 'union', 'array'])

/**
 * A React Hook Form resolver that converts the form state and validates it
 * with the schema. Messages are placed where React Hook Form expects them:
 * by field path, under `root` for the form as a whole, and under
 * `<path>.root` for a group or an array as a whole, which leaves room for
 * the messages of the fields inside it.
 *
 * A message for a field that is not on screen (a hidden field, or one the
 * form does not render) goes to the form as a whole with the name of the
 * field, so a form never refuses to submit without saying why.
 */
const createResolver =
  (source: Source): Resolver<FieldValues> =>
  state => {
    const { requiredMessage } = source
    const result = parseFormValues(
      source.schema,
      state,
      requiredMessage === undefined ? {} : { requiredMessage }
    )

    if (result.success) {
      return { values: result.data as FieldValues, errors: {} }
    }

    const errors: FieldValues = {}
    let formMessage = result.errors['']
    let orphan: string | undefined

    for (const [path, message] of Object.entries(result.errors)) {
      if (path === '') continue

      const node = locate(source.root, path).found?.node

      if (!source.shown.has(path)) {
        orphan ??= `${node?.label ?? path}: ${message}`
        continue
      }

      const target = node && CONTAINERS.has(node.kind) ? `${path}.root` : path

      set(errors, target, { type: 'schema', message })
    }

    formMessage ??= orphan

    if (formMessage !== undefined) {
      set(errors, 'root', { type: 'schema', message: formMessage })
    }

    return { values: {}, errors }
  }

export { createResolver }
