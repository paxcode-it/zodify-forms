import type { DateNode, NumberNode, StringNode } from '@/describe/types'

/** A field whose control is a text-like `<input>`. */
type TextNode = StringNode | NumberNode | DateNode

/** The text an `<input>` shows for a value of the schema. */
const toText = (node: TextNode, value: unknown): string => {
  if (value === undefined || value === null) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 10)

  if (node.kind === 'date' && node.format === 'iso-datetime') {
    // `<input type="datetime-local">` wants local time without a zone:
    // 2026-01-02T03:04.
    const date = new Date(String(value))

    if (Number.isNaN(date.getTime())) return String(value)

    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)

    return local.toISOString().slice(0, 16)
  }

  return String(value)
}

/** The value of the schema for the text of an `<input>`. */
const fromText = (node: TextNode, text: string): unknown => {
  // An empty input means "no value", which is what optional fields expect.
  if (text === '') return node.nullable ? null : undefined
  if (node.kind === 'number') return Number(text)
  if (node.kind !== 'date' || node.format === 'iso-date') return text

  const date = new Date(text)

  if (node.format === 'date') return date

  // Left as typed when it is not a date, so validation reports it.
  return Number.isNaN(date.getTime()) ? text : date.toISOString()
}

export type { TextNode }
export { fromText, toText }
