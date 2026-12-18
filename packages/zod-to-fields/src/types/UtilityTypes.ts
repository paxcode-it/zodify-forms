import type * as z4 from 'zod/v4/core'

import type {
  InputBooleanFieldOptions,
  InputEnumFieldOptions,
  InputNumberFieldOptions,
  InputStringFieldOptions,
} from '@/types/FieldOptions'

/**
 * Type-level counterpart of `unwrapZodType`: strips optional, nullable,
 * default, readonly, catch, pipe and lazy wrappers from a schema type.
 */
export type UnwrapZodType<T> =
  T extends z4.$ZodPipe<infer In, infer Out>
    ? In extends z4.$ZodTransform
      ? UnwrapZodType<Out>
      : UnwrapZodType<In>
    : T extends z4.$ZodLazy<infer Inner>
      ? UnwrapZodType<Inner>
      : T extends { _zod: { def: { innerType: infer Inner } } }
        ? UnwrapZodType<Inner>
        : T

type BaseTypeToOptions<T> = T extends z4.$ZodBoolean
  ? Partial<InputBooleanFieldOptions>
  : T extends z4.$ZodString
    ? Partial<InputStringFieldOptions>
    : T extends z4.$ZodNumber
      ? Partial<InputNumberFieldOptions>
      : T extends z4.$ZodEnum
        ? Partial<InputEnumFieldOptions>
        : T extends z4.$ZodObject
          ? MappedFieldOptions<T>
          : never

/** Options accepted for a single schema field, whatever it is wrapped in. */
export type FieldValueToOptions<T> = T extends z4.$ZodType
  ? BaseTypeToOptions<UnwrapZodType<T>>
  : never

/** Options object mirroring the shape of an object schema. */
export type MappedFieldOptions<T extends z4.$ZodObject> = {
  [K in keyof T['_zod']['def']['shape']]?: FieldValueToOptions<
    T['_zod']['def']['shape'][K]
  >
}
