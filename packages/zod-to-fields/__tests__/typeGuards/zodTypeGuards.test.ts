import { describe, expect, it } from 'bun:test'
import * as z from 'zod'

import {
  isZodBoolean,
  isZodEnum,
  isZodNumber,
  isZodString,
} from '@/utils/typeGuards/zodTypeGuards'

describe('Type guards for Zod types', () => {
  // Test for isZodString
  it('should identify ZodString', () => {
    // Arrange
    const zodString = z.string()

    // Act
    const result = isZodString(zodString)

    // Assert
    expect(result).toBe(true)
  })

  // Test for isZodNumber
  it('should identify ZodNumber', () => {
    // Arrange
    const zodNumber = z.number()

    // Act
    const result = isZodNumber(zodNumber)

    // Assert
    expect(result).toBe(true)
  })

  // Test for isZodBoolean
  it('should identify ZodBoolean', () => {
    // Arrange
    const zodBoolean = z.boolean()

    // Act
    const result = isZodBoolean(zodBoolean)

    // Assert
    expect(result).toBe(true)
  })

  // Test for isZodEnum
  it('should identify ZodEnum', () => {
    // Arrange
    const zodEnum = z.enum(['apple', 'banana'])

    // Act
    const result = isZodEnum(zodEnum)

    // Assert
    expect(result).toBe(true)
  })

  // In Zod 4 native enums are plain enums
  it('should identify native enums as ZodEnum', () => {
    // Arrange
    enum Fruits {
      Apple,
      Banana,
    }
    const zodNativeEnum = z.nativeEnum(Fruits)

    // Act
    const result = isZodEnum(zodNativeEnum)

    // Assert
    expect(result).toBe(true)
  })
})
