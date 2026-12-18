import type * as z4 from 'zod/v4/core'

import type { UnwrapZodType } from '@/types/UtilityTypes'
import { isZodArray, isZodObject } from '@/utils/typeGuards/zodTypeGuards'
import { recursiveSchemaError, unwrapChain } from '@/utils/unwrap'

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
  return unwrapChain(zodType).at(-1) as UnwrapZodType<T>
}

const collectKeys = (
  schema: z4.$ZodType,
  parentKey: string,
  ancestors: readonly z4.$ZodType[]
): string[] => {
  const baseType: z4.$ZodType = unwrapZodType(schema)

  if (isZodArray(baseType)) {
    return collectKeys(baseType._zod.def.element, parentKey, ancestors)
  }

  if (isZodObject(baseType)) {
    if (ancestors.includes(baseType)) throw recursiveSchemaError(parentKey)

    const nextAncestors = [...ancestors, baseType]

    return Object.entries(baseType._zod.def.shape).flatMap(([key, value]) =>
      collectKeys(value, parentKey ? `${parentKey}.${key}` : key, nextAncestors)
    )
  }

  return [parentKey].filter(Boolean)
}

/**
 * Recursively retrieves the keys of a Zod schema including nested keys.
 * Wrappers (optional, nullable, default, ...) are unwrapped to get the underlying type.
 * If the schema contains an array, it retrieves the keys of the array's elements.
 *
 * @param schema - The Zod schema from which to retrieve the keys.
 * @param parentKey - A prefix to be prepended to each nested key. Useful for nested objects.
 * @returns An array of string keys.
 * @throws Will throw an error if an object schema contains itself.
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

  return collectKeys(schema, parentKey, [])
}

export { unwrapZodType, zodKeys }
