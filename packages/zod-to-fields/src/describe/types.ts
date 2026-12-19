/**
 * Field configuration read from Zod metadata (`schema.meta({ ... })`).
 * Any other key set in the metadata is passed through unchanged.
 */
interface FieldMeta {
  /** Label shown next to the field. Defaults to a readable form of the key. */
  label?: string | undefined
  /** Zod's own metadata key. Used as the label when `label` is not set. */
  title?: string | undefined
  /** Help text. Also set by `schema.describe('...')`. */
  description?: string | undefined
  placeholder?: string | undefined
  /** `true` leaves the field out of the description entirely. */
  hidden?: boolean | undefined
  /**
   * Labels for the options of an enum, by the text of their value:
   * `{ admin: 'Administrator' }`. Options left out keep a readable form of
   * their name.
   */
  optionLabels?: Record<string, string> | undefined
  [key: string]: unknown
}

declare module 'zod/v4/core' {
  interface GlobalMeta {
    /** Label shown next to the field. Defaults to a readable form of the key. */
    label?: string | undefined
    placeholder?: string | undefined
    /** `true` leaves the field out of forms generated from the schema. */
    hidden?: boolean | undefined
    /** Labels for the options of an enum, by the text of their value. */
    optionLabels?: Record<string, string> | undefined
  }
}

interface FieldOption {
  label: string
  value: string | number | boolean
}

interface NodeBase {
  /** Key in the parent object, for example `'city'`. `'*'` for array elements. */
  key: string
  /** Dot path from the root, for example `'address.city'` or `'tags.*.name'`. */
  path: string
  /** `meta.label`, then `meta.title`, then a readable form of the key. */
  label: string
  /** `false` when the field is optional, nullable or has a default. */
  required: boolean
  /** `true` when the field accepts `null`. */
  nullable: boolean
  /**
   * Value from `.default()` or `.prefault()`. Absent when there is none.
   * A default given as a function is called every time this is read, and
   * an array or object default is a new copy on every read, as in Zod.
   */
  defaultValue?: unknown
  meta: FieldMeta
}

interface StringNode extends NodeBase {
  kind: 'string'
  /** Zod string format, for example `'email'`, `'url'`, `'uuid'` or `'time'`. */
  format?: string
  minLength?: number
  maxLength?: number
}

interface NumberNode extends NodeBase {
  kind: 'number'
  /** `true` for `z.int()` and `z.number().int()`. */
  int: boolean
  /** Inclusive lower limit. Exclusive limits (`gt`) are not reported. */
  min?: number
  /** Inclusive upper limit. Exclusive limits (`lt`) are not reported. */
  max?: number
}

interface BooleanNode extends NodeBase {
  kind: 'boolean'
}

interface EnumNode extends NodeBase {
  kind: 'enum'
  options: FieldOption[]
}

interface DateNode extends NodeBase {
  kind: 'date'
  /**
   * What the value is: `'date'` is a `Date` object (`z.date()`), `'iso-date'`
   * is a `YYYY-MM-DD` string (`z.iso.date()`) and `'iso-datetime'` is an ISO
   * 8601 string (`z.iso.datetime()`).
   */
  format: 'date' | 'iso-date' | 'iso-datetime'
  /**
   * For `'iso-datetime'`: the `precision` given to `z.iso.datetime()`, the
   * number of digits after the seconds (`-1` when the text has no seconds).
   */
  precision?: number
  /** For `'iso-datetime'`: `true` when the text has no time zone (`local`). */
  local?: boolean
}

/** A `z.file()`: the value is a `File`. */
interface FileNode extends NodeBase {
  kind: 'file'
  /** MIME types from `.mime()`, for the `accept` attribute of the input. */
  accept?: string[]
  /** Smallest size in bytes, from `.min()`. */
  minSize?: number
  /** Largest size in bytes, from `.max()`. */
  maxSize?: number
}

interface ObjectNode extends NodeBase {
  kind: 'object'
  /** Child fields in schema order, without hidden fields. */
  fields: FieldNode[]
  /**
   * Keys of the fields hidden with `.meta({ hidden: true })`. They have no
   * control, but `formValues` and `parseFormValues` carry their values.
   */
  hiddenKeys?: string[]
}

interface ArrayNode extends NodeBase {
  kind: 'array'
  /** Description of one element. Its key is `'*'`. */
  element: FieldNode
  minItems?: number
  maxItems?: number
}

interface UnionVariant {
  /** Discriminator value that selects this variant. */
  value: string | number | boolean
  /** Fields of the variant, without the discriminator. */
  fields: FieldNode[]
  /** Keys of the hidden fields of the variant. See `ObjectNode`. */
  hiddenKeys?: string[]
}

/**
 * A `z.discriminatedUnion()`: the fields to show depend on the value of the
 * discriminator field.
 */
interface UnionNode extends NodeBase {
  kind: 'union'
  /** The field that selects the variant. Its options list every variant. */
  discriminator: EnumNode
  variants: UnionVariant[]
}

type LeafNode =
  StringNode | NumberNode | BooleanNode | EnumNode | DateNode | FileNode

type FieldNode = LeafNode | ObjectNode | ArrayNode | UnionNode

export type {
  ArrayNode,
  BooleanNode,
  DateNode,
  EnumNode,
  FieldMeta,
  FieldNode,
  FieldOption,
  FileNode,
  LeafNode,
  NodeBase,
  NumberNode,
  ObjectNode,
  StringNode,
  UnionNode,
  UnionVariant,
}
