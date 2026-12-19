import { type FieldValues, type Resolver, set } from 'react-hook-form'
import type * as z4 from 'zod/v4/core'
import { type FieldNode, parseFormValues } from 'zod-to-fields'

import { locate } from '@/paths'

type Source = {
  schema: z4.$ZodType
  root: FieldNode
  requiredMessage?: string | undefined
}

/**
 * A React Hook Form resolver that converts the form state and validates it
 * with the schema. Messages are placed where React Hook Form expects them:
 * by field path, under `root` for the form as a whole, and under
 * `<path>.root` for an array as a whole.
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

    for (const [path, message] of Object.entries(result.errors)) {
      const isArray = locate(source.root, path).found?.node.kind === 'array'
      const target = path === '' ? 'root' : isArray ? `${path}.root` : path

      set(errors, target, { type: 'schema', message })
    }

    return { values: {}, errors }
  }

export { createResolver }
