import type * as z4 from 'zod/v4/core'

// Internal helpers. This module is not re-exported from the package entry.

const assertZod4Schema = (schema: unknown): void => {
  if (typeof schema !== 'object' || schema === null || !('_zod' in schema)) {
    throw new Error(
      'zod-to-fields requires Zod 4 schemas (from "zod" v4, "zod/v4" or "zod/mini").'
    )
  }
}

const recursiveSchemaError = (path: string): Error =>
  new Error(
    `Recursive schema at "${path}": recursive object schemas are not supported`
  )

/**
 * Returns the schema followed by every schema it wraps, outermost first.
 * The last element is the base schema.
 */
const unwrapChain = (schema: z4.$ZodType): z4.$ZodType[] => {
  assertZod4Schema(schema)

  const chain: z4.$ZodType[] = []
  let current: z4.$ZodType = schema

  for (;;) {
    if (chain.includes(current)) {
      throw new Error(
        'Recursive schema: a schema wraps itself and has no base type'
      )
    }

    chain.push(current)

    const def = (current as z4.$ZodTypes)._zod.def

    switch (def.type) {
      case 'optional':
      case 'nullable':
      case 'nonoptional':
      case 'default':
      case 'prefault':
      case 'catch':
      case 'readonly':
        current = def.innerType
        break
      case 'pipe':
        // `schema.transform(fn)` keeps the input schema on `in`, while
        // `z.preprocess(fn, schema)` puts the transform there instead.
        current = def.in._zod.def.type === 'transform' ? def.out : def.in
        break
      case 'lazy':
        // `_zod.innerType` is the cached result of the getter, so the same
        // instance comes back every time and cycles can be detected.
        current = (current as z4.$ZodLazy)._zod.innerType ?? def.getter()
        break
      default:
        return chain
    }
  }
}

export { assertZod4Schema, recursiveSchemaError, unwrapChain }
