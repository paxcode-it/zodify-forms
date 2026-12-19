import type { ChangeEvent, ComponentType, ReactNode } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import type * as z4 from 'zod/v4/core'
import type {
  ArrayNode,
  BooleanNode,
  DateNode,
  EnumNode,
  FieldNode,
  FieldOption,
  FileNode,
  NumberNode,
  ObjectNode,
  StringNode,
  UnionNode,
} from 'zod-to-fields'

/** The value of an option of an enum field. */
type OptionValue = FieldOption['value']

/** What a field component connects to its control. */
interface FieldControl<Value> {
  name: string
  /**
   * The current value. A string, number or date field is not controlled:
   * spread `field` on its `<input>` and typing renders nothing. Reading
   * `value` there turns the field into a controlled one, which renders on
   * every change. `value` is left out of `{...field}` for that reason.
   */
  value: Value
  /**
   * Only for string, number and date fields, and part of `{...field}`: the
   * text the input starts with, so that HTML rendered on the server has it.
   * It is `undefined` once the component has read `value`.
   */
  defaultValue?: Value | undefined
  /**
   * Accepts the new value or the change event of a native control, so
   * `<input {...field} />` works.
   */
  onChange: (value: Value | ChangeEvent<HTMLElement>) => void
  onBlur: () => void
  ref: (element: unknown) => void
}

/**
 * Props of a field component.
 *
 * @example
 * function TextField({ field, id, label, error, node }: FieldProps<string, StringNode>) {
 *   return (
 *     <div>
 *       <label htmlFor={id}>{label}</label>
 *       <input id={id} {...field} aria-invalid={error ? true : undefined} />
 *       {error ? <p role="alert">{error}</p> : null}
 *     </div>
 *   )
 * }
 */
interface FieldProps<Value = unknown, Node extends FieldNode = FieldNode> {
  /** Spread on the control, or connect `value` and `onChange` yourself. */
  field: FieldControl<Value>
  /** Unique id for the control; use it as `htmlFor` of the label. */
  id: string
  label: string
  description?: string | undefined
  placeholder?: string | undefined
  required: boolean
  /** Validation message of this field, when it is invalid. */
  error?: string | undefined
  /** The field node from `zod-to-fields`: options, format, limits, meta. */
  node: Node
}

/** Props of a `string` component. `field.value` is the text of the input. */
type StringFieldProps = FieldProps<string, StringNode>
/** Props of a `number` component. `field.value` is the text of the input. */
type NumberFieldProps = FieldProps<string, NumberNode>
/** Props of a `date` component. `field.value` is the text of the input. */
type DateFieldProps = FieldProps<string, DateNode>
/** Props of a `boolean` component. */
type BooleanFieldProps = FieldProps<boolean, BooleanNode>
/** Props of an `enum` component. `field.value` is the selected option's value. */
type EnumFieldProps = FieldProps<OptionValue | undefined, EnumNode>
/** Props of a `multiselect` component. `field.value` is the selected values. */
type MultiselectFieldProps = FieldProps<OptionValue[], ArrayNode>
/**
 * Props of a `file` component. `field.value` is the chosen `File`;
 * `field.onChange` takes a `File`, or the change event of a file input.
 */
type FileFieldProps = FieldProps<File | undefined, FileNode>

/**
 * The components a form is rendered with, one per kind of field. Text,
 * number and date components work with the text of their input.
 */
interface FieldComponents {
  string: ComponentType<StringFieldProps>
  number: ComponentType<NumberFieldProps>
  date: ComponentType<DateFieldProps>
  boolean: ComponentType<BooleanFieldProps>
  /** A single choice from the options of the field. */
  enum: ComponentType<EnumFieldProps>
  /** An array of enums: any number of choices from the options. */
  multiselect: ComponentType<MultiselectFieldProps>
  /** A `z.file()`: one file to upload. */
  file: ComponentType<FileFieldProps>
}

/** A field component of any kind, as stored in the component map. */
// biome-ignore lint/suspicious/noExplicitAny: components of every value type have to fit in one map
type AnyFieldComponent = ComponentType<FieldProps<any, any>>

/** Props of the component that wraps a nested object or a union. */
interface ObjectLayoutProps {
  label: string
  description?: string | undefined
  /** Message for the group as a whole, for example from `.refine()`. */
  error?: string | undefined
  node: ObjectNode | UnionNode
  children: ReactNode
}

/** One row of an array field. */
interface ArrayRow {
  /** Stable key for the row. */
  key: string
  index: number
  /** The controls of the row. */
  children: ReactNode
  /** Message for the row as a whole, for example from `.refine()`. */
  error?: string | undefined
  remove: () => void
}

/** Props of the component that renders an array field. */
interface ArrayLayoutProps {
  label: string
  description?: string | undefined
  /** Message for the array as a whole, for example "too many items". */
  error?: string | undefined
  node: ArrayNode
  rows: ArrayRow[]
  /** Adds an empty row. */
  append: () => void
}

interface SubmitLayoutProps {
  children: ReactNode
  /** `true` while `onSubmit` is running. */
  submitting: boolean
}

interface FormErrorLayoutProps {
  message: string
}

/** The components around fields. */
interface LayoutComponents {
  object: ComponentType<ObjectLayoutProps>
  array: ComponentType<ArrayLayoutProps>
  submit: ComponentType<SubmitLayoutProps>
  /** A message for the form as a whole, for example from `.refine()`. */
  formError: ComponentType<FormErrorLayoutProps>
}

/**
 * Register your forms object to get autocomplete for
 * `.meta({ component: '...' })` in schemas. Optional.
 *
 * @example
 * export const forms = createZodifyForms({ components: { textarea: Textarea } })
 *
 * declare module 'zodify-forms' {
 *   interface Register {
 *     forms: typeof forms
 *   }
 * }
 */
// biome-ignore lint/suspicious/noEmptyInterface: meant to be augmented by applications
interface Register {}

/** Names accepted by `.meta({ component })`. */
type ComponentName = Register extends {
  forms: { components: infer Components }
}
  ? keyof Components & string
  : string

declare module 'zod/v4/core' {
  interface GlobalMeta {
    /** Name of the registered component that renders this field. */
    component?: ComponentName | undefined
  }
}

/** Values that are objects to JavaScript but one value to a form. */
type Atom = Date | { arrayBuffer(): unknown; readonly size: number }

/** The keys of an object as text: `1` is `'1'`, as in a dot path. */
type Key<Values> = Exclude<keyof Values, symbol>

/** Every dot path into `Values`: `'email'`, `'address.city'`, `'tags.0.name'`. */
type Path<Values> = Values extends readonly (infer Item)[]
  ? `${number}` | `${number}.${Path<Item>}`
  : Values extends Atom
    ? never
    : Values extends object
      ? {
          [Name in Key<Values>]:
            | `${Name}`
            | `${Name}.${Path<NonNullable<Values[Name]>>}`
        }[Key<Values>]
      : never

/** The top-level keys of `Values`, across the variants of a union. */
type TopLevelKey<Values> = Values extends object ? `${Key<Values>}` : never

/** The value one step into `Values`: a key of an object, or an item. */
type Step<Values, Name extends string> = Values extends readonly (infer Item)[]
  ? Name extends `${number}`
    ? NonNullable<Item>
    : never
  : Values extends object
    ? {
        [Item in Key<Values>]: `${Item}` extends Name
          ? NonNullable<Values[Item]>
          : never
      }[Key<Values>]
    : never

/** The value at a dot path of `Values`. */
type ValueAt<
  Values,
  Name extends string,
> = Name extends `${infer Head}.${infer Rest}`
  ? ValueAt<Step<Values, Head>, Rest>
  : Step<Values, Name>

/** The rows of a value that is an array of objects; `never` for others. */
type Rows<Value> = Value extends readonly (infer Item)[]
  ? NonNullable<Item> extends Atom | readonly unknown[]
    ? never
    : NonNullable<Item> extends object
      ? NonNullable<Item>
      : never
  : never

/**
 * The rows of the array at `Name`; `never` when it has no rows. Across the
 * variants of a union, one variant with rows under that name is enough.
 */
type RowAt<Values, Name extends string> = Rows<ValueAt<Values, Name>>

/** The name of a field of the schema, as a dot path. */
type FieldName<Schema extends z4.$ZodType> = Path<NonNullable<z4.input<Schema>>>

/** The names of the fields that are arrays of objects: what `form.Array` takes. */
type ArrayFieldName<Schema extends z4.$ZodType> = {
  [Name in FieldName<Schema>]: [
    RowAt<NonNullable<z4.input<Schema>>, Name>,
  ] extends [never]
    ? never
    : Name
}[FieldName<Schema>]

type DeepPartial<Values> = Values extends readonly (infer Item)[]
  ? DeepPartial<Item>[]
  : Values extends Atom
    ? Values
    : Values extends object
      ? { [Key in keyof Values]?: DeepPartial<Values[Key]> }
      : Values

/** Values to start a form from; anything left out starts empty. */
type DefaultValues<Schema extends z4.$ZodType> = DeepPartial<z4.input<Schema>>

/** Per-slot settings that take precedence over the schema's metadata. */
interface FieldOverrides<Names extends string> {
  label?: string
  description?: string
  placeholder?: string
  /** Name of the registered component to render this field with. */
  component?: Names
}

interface FieldSlotProps<Schema extends z4.$ZodType, Names extends string>
  extends FieldOverrides<Names> {
  /** Dot path of the field. Checked against the schema. */
  name: FieldName<Schema>
}

/** One row, as the function given to `form.Array` receives it. */
interface RowApi<Row, Names extends string> {
  /** Position of the row, from 0. */
  index: number
  /** One field of this row, by its dot path inside the row. */
  Field: (props: FieldOverrides<Names> & { name: Path<Row> }) => ReactNode
  remove: () => void
}

interface ArraySlotProps<
  Schema extends z4.$ZodType,
  Names extends string,
  Name extends string,
> {
  /** Dot path of an array of objects. Checked against the schema. */
  name: Name
  label?: string
  description?: string
  /** Lays out one row. Called for every row of the array. */
  children: (
    row: RowApi<RowAt<NonNullable<z4.input<Schema>>, Name>, Names>
  ) => ReactNode
}

interface FieldsSlotProps<Schema extends z4.$ZodType> {
  /** Render only these top-level fields, in schema order. */
  only?: TopLevelKey<NonNullable<z4.input<Schema>>>[]
  /** Render every top-level field but these. */
  except?: TopLevelKey<NonNullable<z4.input<Schema>>>[]
}

type FormElementProps = Omit<
  React.ComponentProps<'form'>,
  'onSubmit' | 'children'
>

/**
 * What `onSubmit` returns (or resolves to) to show messages that only the
 * server knows, such as "already registered".
 */
interface SubmitResult {
  /**
   * Messages by the dot path of their field (`'email'`, `'tags.0.name'`),
   * with `''` for the form as a whole: the `errors` of `parseFormData`.
   */
  errors?: Record<string, string> | undefined
}

/**
 * Called with the output of the schema when the form is valid. To show
 * messages from the server, return a `SubmitResult` (`{ errors }`) or a
 * promise of one. Anything else it returns is ignored, so a server action
 * can be passed as it is, whatever its result type.
 */
type SubmitHandler<Schema extends z4.$ZodType> = (
  values: z4.output<Schema>
) => unknown

interface RootSlotProps<Schema extends z4.$ZodType> extends FormElementProps {
  /**
   * Called with the output of the schema when the form is valid. Return
   * `{ errors }` (or a promise of it) to show messages from the server.
   */
  onSubmit: SubmitHandler<Schema>
  children?: ReactNode
}

interface SubmitSlotProps {
  /** Text of the button. Default: "Submit". */
  children?: ReactNode
}

/** What `useForm` returns. */
interface FormApi<Schema extends z4.$ZodType, Names extends string> {
  /** The `<form>` element. Validates with the schema on submit. */
  Root: (props: RootSlotProps<Schema>) => ReactNode
  /** One field by name, or a whole group for an object, array or union. */
  Field: (props: FieldSlotProps<Schema, Names>) => ReactNode
  /** All top-level fields, or those selected with `only` / `except`. */
  Fields: (props: FieldsSlotProps<Schema>) => ReactNode
  /**
   * An array of objects whose rows you lay out: the function you pass as
   * children gets `row.Field`, `row.index` and `row.remove`.
   */
  Array: <Name extends ArrayFieldName<Schema>>(
    props: ArraySlotProps<Schema, Names, Name>
  ) => ReactNode
  /** The message for the form as a whole, if there is one. */
  FormError: () => ReactNode
  Submit: (props: SubmitSlotProps) => ReactNode
  /**
   * Puts the form back to the values it started with. With `values`, the
   * form starts over from those instead.
   */
  reset: (values?: DefaultValues<Schema>) => void
  /** The underlying React Hook Form instance, as an escape hatch. */
  rhf: UseFormReturn<FieldValues>
}

interface UseFormOptions<Schema extends z4.$ZodType> {
  /** A `z.object()` or `z.discriminatedUnion()` schema. Keep it stable. */
  schema: Schema
  defaultValues?: DefaultValues<Schema> | undefined
}

interface FormProps<Schema extends z4.$ZodType>
  extends UseFormOptions<Schema>,
    FormElementProps {
  /**
   * Called with the output of the schema when the form is valid. Return
   * `{ errors }` (or a promise of it) to show messages from the server.
   */
  onSubmit: SubmitHandler<Schema>
  /** Text of the submit button. Default: "Submit". */
  children?: ReactNode
}

/** What a text handed to `useTranslate` is. */
interface TextInfo {
  type: 'label' | 'description' | 'placeholder' | 'option' | 'error'
  /**
   * Path of the field in the schema, with `*` for array items
   * (`'tags.*.name'`). `''` for a message of the form as a whole.
   */
  path: string
  /** For `'option'`: the value of the option. */
  value?: OptionValue
}

/** Returns the text to show for a text that comes from the schema. */
type Translate = (text: string, info: TextInfo) => string

/** What `createZodifyForms` returns. */
interface ZodifyForms<Names extends string> {
  /** A complete form generated from a schema. */
  Form: <Schema extends z4.$ZodType>(props: FormProps<Schema>) => ReactNode
  /** The parts of a form, to lay out yourself. */
  useForm: <Schema extends z4.$ZodType>(
    options: UseFormOptions<Schema>
  ) => FormApi<Schema, Names>
  /** The registered field components, by name. */
  components: Record<Names, AnyFieldComponent>
}

export type {
  AnyFieldComponent,
  ArrayFieldName,
  ArrayLayoutProps,
  ArrayRow,
  ArraySlotProps,
  BooleanFieldProps,
  ComponentName,
  DateFieldProps,
  DefaultValues,
  EnumFieldProps,
  FieldComponents,
  FieldControl,
  FieldName,
  FieldOverrides,
  FieldProps,
  FieldSlotProps,
  FieldsSlotProps,
  FileFieldProps,
  FormApi,
  FormErrorLayoutProps,
  FormProps,
  LayoutComponents,
  MultiselectFieldProps,
  NumberFieldProps,
  ObjectLayoutProps,
  OptionValue,
  Register,
  RootSlotProps,
  RowApi,
  StringFieldProps,
  SubmitHandler,
  SubmitLayoutProps,
  SubmitResult,
  SubmitSlotProps,
  TextInfo,
  Translate,
  UseFormOptions,
  ZodifyForms,
}
