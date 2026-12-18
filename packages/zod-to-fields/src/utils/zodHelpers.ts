import type * as z4 from 'zod/v4/core'

import type { UnwrapZodType } from '@/types/UtilityTypes'
import { isZodArray, isZodObject } from '@/utils/typeGuards/zodTypeGuards'

const assertZod4Schema = (schema: unknown): void => {
  if (typeof schema !== 'object' || schema === null || !('_zod' in schema)) {
    throw new Error(
      'zod-to-fields requires Zod 4 schemas (from "zod" v4, "zod/v4" or "zod/mini").'
    )
  }
}

/**
 * Strips wrappers such as `.optional()`, `.nullable()`, `.default()`,
 * `.readonly()`, `.catch()`, `.transform()` and `z.lazy()` and returns the
 * schema that describes the value the user actually types in.
 *
 * @example
 *
 * unwrapZodType(z.string().optional().default('a')) // z.string()
 */
const unwrapZodType = <T extends z4.$ZodType>(zodType: T): UnwrapZodType<T> => {
  assertZod4Schema(zodType)

  let current: z4.$ZodType = zodType

  for (;;) {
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
        current = def.getter()
        break
      default:
        return current as UnwrapZodType<T>
    }
  }
}

/**
 * Recursively retrieves the keys of a Zod schema including nested keys.
 * Wrappers (optional, nullable, default, ...) are unwrapped to get the underlying type.
 * If the schema contains an array, it retrieves the keys of the array's elements.
 *
 * @param schema - The Zod schema from which to retrieve the keys.
 * @param parentKey - A prefix to be prepended to each nested key. Useful for nested objects.
 * @returns An array of string keys.
 * @example
 *
 * const nestedSchema = z.object({
 *   username: z.string(),
 *   address: z.object({
 *     street: z.string(),
 *     zip: z.string()
 *   })
 * });
 *
 * zodKeys(nestedSchema); // Returns ['username', 'address.street', 'address.zip']
 */
const zodKeys = (schema: z4.$ZodType, parentKey: string = ''): string[] => {
  if (schema === null || schema === undefined) return []

  const baseType: z4.$ZodType = unwrapZodType(schema)

  if (isZodArray(baseType)) {
    return zodKeys(baseType._zod.def.element, parentKey)
  }

  if (isZodObject(baseType)) {
    return Object.entries(baseType._zod.def.shape).flatMap(([key, value]) =>
      zodKeys(value, parentKey ? `${parentKey}.${key}` : key)
    )
  }

  return [parentKey].filter(Boolean)
}

export { unwrapZodType, zodKeys }
