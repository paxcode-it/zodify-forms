import type { DateNode, NumberNode, StringNode } from '@/describe/types'

/** A field whose control is a text-like `<input>`. */
type TextNode = StringNode | NumberNode | DateNode

/** Text that ends with a time zone: `Z`, `+02:00` or `-0500`. */
const ZONED = /(?:Z|[+-]\d\d(?::?\d\d)?)$/i

const isValidDate = (date: Date): boolean => !Number.isNaN(date.getTime())

/** Drops a time that is all zeros from `YYYY-MM-DDTHH:mm:ss.sss`. */
const shortest = (stamp: string): string => {
  if (!stamp.endsWith('.000')) return stamp

  return stamp.endsWith(':00.000') ? stamp.slice(0, 16) : stamp.slice(0, 19)
}

/** Cuts or pads `YYYY-MM-DDTHH:mm[:ss[.sss]]` to the digits Zod expects. */
const withPrecision = (stamp: string, precision: number): string => {
  const full = `${stamp}${':00.000'.slice(Math.max(0, stamp.length - 16))}`

  if (precision < 0) return full.slice(0, 16)
  if (precision === 0) return full.slice(0, 19)

  return full.slice(0, 20 + precision).padEnd(20 + precision, '0')
}

/** A decimal number, as `<input type="number">` accepts it. */
const DECIMAL = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i

/** The text an `<input>` shows for a value of the schema. */
const toText = (node: TextNode, value: unknown): string => {
  if (value === undefined || value === null) return ''

  if (value instanceof Date) {
    // A calendar day in UTC, the way `input.valueAsDate` reads and writes
    // an `<input type="date">`.
    return isValidDate(value) ? value.toISOString().slice(0, 10) : ''
  }

  if (node.kind === 'date' && node.format === 'iso-datetime') {
    const text = String(value)

    // Local date-times have no zone, so there is nothing to convert.
    if (node.local && !ZONED.test(text)) return text

    // `<input type="datetime-local">` wants local time without a zone:
    // 2026-01-02T03:04, with seconds only when they are not zero.
    const date = new Date(text)

    if (!isValidDate(date)) return text

    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)

    return shortest(local.toISOString().slice(0, 23))
  }

  return String(value)
}

/** The value of the schema for the text of an `<input>`. */
const fromText = (node: TextNode, text: string): unknown => {
  // An empty input means "no value", which is what optional fields expect.
  if (text === '') return node.nullable ? null : undefined

  if (node.kind === 'number') {
    const trimmed = text.trim()

    // `Number('  ')` is 0, which nobody typed.
    if (trimmed === '') return fromText(node, '')

    // `Number()` also reads `0x10` and `Infinity`. Anything but a decimal
    // number is not a number, which validation reports.
    return DECIMAL.test(trimmed) ? Number(trimmed) : Number.NaN
  }

  if (node.kind !== 'date' || node.format === 'iso-date') return text

  if (node.format === 'date') return new Date(text)

  // Already a complete ISO date-time, such as the value being edited.
  if (ZONED.test(text)) return text

  if (node.local) {
    return node.precision === undefined
      ? text
      : withPrecision(text, node.precision)
  }

  const date = new Date(text)

  // Left as typed when it is not a date, so validation reports it.
  if (!isValidDate(date)) return text

  const stamp = date.toISOString().slice(0, 23)

  return `${node.precision === undefined ? stamp : withPrecision(stamp, node.precision)}Z`
}

export type { TextNode }
export { fromText, toText }
