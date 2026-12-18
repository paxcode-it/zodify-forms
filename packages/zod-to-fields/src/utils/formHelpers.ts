import type * as z4 from 'zod/v4/core'

import { isZodEnum } from '@/utils/typeGuards/zodTypeGuards'

type DefaultFieldOptions = {
  id: string
  label: string
  name: string
  tag: 'select' | 'input'
}

const capitalize = (value: string): string =>
  value.charAt(0).toUpperCase() + value.slice(1)

/**
 * @param fieldKey - The key of the field in the object schema.
 * @param baseType - The field schema with all wrappers already removed.
 */
const setDefaultOptions = (
  fieldKey: string,
  baseType: z4.$ZodType
): DefaultFieldOptions => {
  return {
    id: fieldKey,
    label: capitalize(fieldKey),
    name: fieldKey,
    tag: isZodEnum(baseType) ? 'select' : 'input',
  }
}

export { capitalize, setDefaultOptions }
