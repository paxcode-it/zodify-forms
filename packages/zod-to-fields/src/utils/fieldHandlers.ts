import type * as z4 from 'zod/v4/core'

import type {
  InputBooleanFieldOptions,
  InputEnumFieldOptions,
  InputNumberFieldOptions,
  InputStringFieldOptions,
} from '@/types/FieldOptions'
import { capitalize } from '@/utils/formHelpers'

const handleZodString = (
  fieldOptions: InputStringFieldOptions
): InputStringFieldOptions => {
  return { ...fieldOptions, type: fieldOptions.type ?? 'text' }
}

const handleZodNumber = (
  fieldOptions: InputNumberFieldOptions
): InputNumberFieldOptions => {
  return {
    ...fieldOptions,
    inputMode: fieldOptions.inputMode ?? 'numeric',
    type: fieldOptions.type ?? 'number',
  }
}

const handleZodBoolean = (
  fieldOptions: InputBooleanFieldOptions
): InputBooleanFieldOptions => {
  return { ...fieldOptions, type: fieldOptions.type ?? 'checkbox' }
}

/**
 * Builds `{ label, value }` pairs from the entries of an enum schema.
 * Numeric TypeScript enums also contain reverse mappings (`{ 0: 'apple' }`),
 * which are not real members and are skipped.
 */
const enumEntriesToOptions = (
  entries: z4.util.EnumLike
): Array<{ label: string; value: string | number }> => {
  const numericValues = new Set(
    Object.values(entries).filter(value => typeof value === 'number')
  )

  return Object.entries(entries)
    .filter(([key]) => !numericValues.has(Number(key)))
    .map(([key, value]) => ({ label: capitalize(key), value }))
}

/**
 * Handles `z.enum([...])`, `z.enum({...})` and `z.nativeEnum(...)`, which are
 * all the same schema type in Zod 4.
 */
const handleZodEnum = (
  fieldOptions: InputEnumFieldOptions,
  fieldValue: z4.$ZodEnum
): InputEnumFieldOptions => {
  const options =
    fieldOptions.options ?? enumEntriesToOptions(fieldValue._zod.def.entries)

  if (fieldOptions.tag === 'select') {
    return { ...fieldOptions, options, type: fieldOptions.type ?? 'select' }
  }

  return { ...fieldOptions, options, type: fieldOptions.type ?? 'checkbox' }
}

export { handleZodBoolean, handleZodEnum, handleZodNumber, handleZodString }
