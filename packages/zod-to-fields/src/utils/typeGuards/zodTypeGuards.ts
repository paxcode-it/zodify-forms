import type * as z4 from 'zod/v4/core'

// Schemas are discriminated on `_zod.def.type` instead of `instanceof`, so the
// guards work for both `zod` and `zod/mini` schemas.

function isZodString(value: z4.$ZodType): value is z4.$ZodString {
  return value._zod.def.type === 'string'
}

function isZodNumber(value: z4.$ZodType): value is z4.$ZodNumber {
  return value._zod.def.type === 'number'
}

function isZodBoolean(value: z4.$ZodType): value is z4.$ZodBoolean {
  return value._zod.def.type === 'boolean'
}

// Covers `z.enum([...])`, `z.enum({...})` and `z.nativeEnum(...)`.
function isZodEnum(value: z4.$ZodType): value is z4.$ZodEnum {
  return value._zod.def.type === 'enum'
}

function isZodObject(value: z4.$ZodType): value is z4.$ZodObject {
  return value._zod.def.type === 'object'
}

function isZodArray(value: z4.$ZodType): value is z4.$ZodArray {
  return value._zod.def.type === 'array'
}

export {
  isZodArray,
  isZodBoolean,
  isZodEnum,
  isZodNumber,
  isZodObject,
  isZodString,
}
