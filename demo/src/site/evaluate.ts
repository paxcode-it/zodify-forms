import { z } from 'zod'

export type Evaluated =
  | { schema: z.ZodType; error?: undefined }
  | { schema?: undefined; error: string }

/**
 * Runs the code of the playground with `z` in scope and returns the
 * `schema` it defines. The code is what the visitor typed, on their own
 * machine.
 */
export const evaluate = (code: string): Evaluated => {
  try {
    const schema: unknown = new Function(
      'z',
      `${code}\n;return typeof schema === 'undefined' ? undefined : schema`
    )(z)

    if (typeof schema !== 'object' || schema === null || !('_zod' in schema)) {
      return {
        error:
          'Define the schema as a constant named `schema`: const schema = z.object({ ... })',
      }
    }

    return { schema: schema as z.ZodType }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

/** Text that survives an address: Base64 of UTF-8, without `+`, `/`, `=`. */
export const encodeCode = (code: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(code)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')

export const decodeCode = (text: string): string | undefined => {
  try {
    const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))

    return new TextDecoder().decode(
      Uint8Array.from(binary, char => char.charCodeAt(0))
    )
  } catch {
    return undefined
  }
}
