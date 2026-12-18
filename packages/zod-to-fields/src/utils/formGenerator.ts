import type * as z4 from 'zod/v4/core'
import { globalRegistry } from 'zod/v4/core'

import type {
  InputBooleanFieldOptions,
  InputEnumFieldOptions,
  InputNumberFieldOptions,
  InputStringFieldOptions,
} from '@/types/FieldOptions'
import type {
  FormFieldsArray,
  GenericSingleFieldOptions,
} from '@/types/FormFieldsArray'
import type { MappedFieldOptions } from '@/types/UtilityTypes'
import {
  handleZodBoolean,
  handleZodEnum,
  handleZodNumber,
  handleZodString,
} from '@/utils/fieldHandlers'
import { setDefaultOptions } from '@/utils/formHelpers'
import {
  isZodBoolean,
  isZodEnum,
  isZodNumber,
  isZodObject,
  isZodString,
} from '@/utils/typeGuards/zodTypeGuards'
import { recursiveSchemaError, unwrapChain } from '@/utils/unwrap'
import { unwrapZodType } from '@/utils/zodHelpers'

/**
 * Converts a single (non-object) Zod schema into the options of a form field.
 * @param fieldKey - The key of the field, used for `id`, `name` and the default label.
 * @param fieldValue - The Zod schema of the field. Wrappers such as `.optional()` are looked through.
 * @param fieldOptions - Options that override the generated defaults.
 * @throws Will throw an error if the Zod type is unsupported.
 * @returns The options of the generated field.
 */
function handleFieldValue(
  fieldKey: string,
  fieldValue: z4.$ZodType,
  fieldOptions?: Partial<GenericSingleFieldOptions>
): GenericSingleFieldOptions {
  const baseType: z4.$ZodType = unwrapZodType(fieldValue)
  const options = { ...setDefaultOptions(fieldKey, baseType), ...fieldOptions }

  if (isZodString(baseType)) {
    return handleZodString(options as InputStringFieldOptions)
  }
  if (isZodNumber(baseType)) {
    return handleZodNumber(options as InputNumberFieldOptions)
  }
  if (isZodBoolean(baseType)) {
    return handleZodBoolean(options as InputBooleanFieldOptions)
  }
  if (isZodEnum(baseType)) {
    return handleZodEnum(options as InputEnumFieldOptions, baseType)
  }

  throw new Error(
    `Unsupported Zod type "${baseType._zod.def.type}" for field "${fieldKey}"`
  )
}

type OptionsBuilder<T extends z4.$ZodObject> = {
  withFieldOptions: (fieldOptions: MappedFieldOptions<T>) => OptionsBuilder<T>
  build: () => MappedFieldOptions<T>
}

/**
 * Creates and manages field options based on a Zod schema.
 * @param _schema The object schema the options belong to. Only used to infer the option types.
 * @returns An object containing methods for manipulating field options.
 */
const createOptions = <T extends z4.$ZodObject>(
  _schema: T
): OptionsBuilder<T> => {
  let options: MappedFieldOptions<T> = {}

  /**
   * Merges the provided field options with existing options.
   * @param fieldOptions The field options to merge.
   * @returns An object containing methods for further manipulation or to build the options. Chainable.
   */
  const withFieldOptions = (
    fieldOptions: MappedFieldOptions<T>
  ): OptionsBuilder<T> => {
    options = { ...options, ...fieldOptions }

    return { withFieldOptions, build }
  }

  /**
   * Builds the final options object.
   * @returns The built options object.
   */
  const build = (): MappedFieldOptions<T> => {
    return options
  }

  return { withFieldOptions, build }
}

const generateFieldsFor = (
  schema: z4.$ZodObject,
  options: Record<string, unknown> | undefined,
  ancestors: readonly z4.$ZodType[]
): FormFieldsArray => {
  const finalResult: FormFieldsArray = []

  for (const [fieldKey, fieldValue] of Object.entries(schema._zod.def.shape)) {
    const fieldOptions = options?.[fieldKey]
    const chain = unwrapChain(fieldValue)
    const baseType = chain.at(-1) as z4.$ZodType

    if (isZodObject(baseType)) {
      if (ancestors.includes(baseType)) throw recursiveSchemaError(fieldKey)

      // `.describe()` / `.meta()` can sit on the object or on any wrapper around it
      const description = chain
        .map(wrapped => globalRegistry.get(wrapped)?.description)
        .find(Boolean)

      const fields = generateFieldsFor(
        baseType,
        fieldOptions as Record<string, unknown> | undefined,
        [...ancestors, baseType]
      )

      finalResult.push({ [fieldKey]: { fields, description } })

      continue
    }

    finalResult.push(
      handleFieldValue(
        fieldKey,
        fieldValue,
        fieldOptions as Partial<GenericSingleFieldOptions>
      )
    )
  }

  return finalResult
}

/**
 * Generates an array of form elements based on the given Zod schema and options.
 * @param schema - The Zod object schema.
 * @param options - Additional field options, mirroring the shape of the schema.
 * @returns An array of form fields. Nested objects become `{ [key]: { fields, description } }`.
 * @throws Will throw an error for unsupported field types and for object schemas that contain themselves.
 */
const generateFields = <T extends z4.$ZodObject>(
  schema: T,
  options?: MappedFieldOptions<T>
): FormFieldsArray => {
  const baseSchema: z4.$ZodType = unwrapZodType(schema)

  if (!isZodObject(baseSchema)) {
    throw new Error('generateFields expects a Zod object schema')
  }

  return generateFieldsFor(
    baseSchema,
    options as Record<string, unknown> | undefined,
    [baseSchema]
  )
}

export type { OptionsBuilder }
export { createOptions, generateFields, handleFieldValue }
