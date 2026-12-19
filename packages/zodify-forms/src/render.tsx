import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
} from 'react'
import {
  type FieldValues,
  get,
  type UseFormReturn,
  useController,
  useFieldArray,
  useFormState,
  useWatch,
} from 'react-hook-form'
import type * as z4 from 'zod/v4/core'
import {
  type ArrayNode,
  type BooleanNode,
  type DateNode,
  type EnumNode,
  type FieldNode,
  type FileNode,
  formValues,
  type LeafNode,
  type NumberNode,
  type ObjectNode,
  type StringNode,
  type UnionNode,
} from 'zod-to-fields'

import { joinPath, matchOption } from '@/paths'
import type { Orphan } from '@/resolver'
import type {
  AnyFieldComponent,
  ArrayRow,
  FieldControl,
  FieldOverrides,
  LayoutComponents,
  TextInfo,
  Translate,
} from '@/types'

/** Everything the views of one form share. */
type Instance = {
  schema: z4.$ZodType
  root: ObjectNode | UnionNode
  rhf: UseFormReturn<FieldValues>
  components: Record<string, AnyFieldComponent>
  layout: LayoutComponents
  /** Paths that are on screen right now, with how many views show each. */
  shown: Map<string, number>
  /** The message of the form, when it is about a field off screen. */
  orphan: { current?: Orphan | undefined }
  /** The hook given to `createZodifyForms`, or one that changes nothing. */
  useTranslate: () => Translate
}

/** Leaves every text as the schema has it. */
const untranslated: Translate = text => text

/** The options of an enum, with their labels translated. */
const withOptions = (node: EnumNode, translate: Translate): EnumNode => ({
  ...node,
  options: node.options.map(option => ({
    ...option,
    label: translate(option.label, {
      type: 'option',
      path: node.path,
      value: option.value,
    }),
  })),
})

/** The node a component gets: the labels of its options are translated. */
const translated = <Node extends FieldNode>(
  node: Node,
  translate: Translate
): Node => {
  if (translate === untranslated) return node
  if (node.kind === 'enum') return withOptions(node, translate) as Node

  if (node.kind === 'array' && node.element.kind === 'enum') {
    return { ...node, element: withOptions(node.element, translate) }
  }

  return node
}

type Overrides = FieldOverrides<string>

type ViewProps<Node extends FieldNode = FieldNode> = {
  instance: Instance
  node: Node
  /** Concrete dot path, with row indexes in place of `*`. */
  path: string
  overrides?: Overrides | undefined
}

type Texts<Node extends FieldNode> = {
  /** Label, description and placeholder, to spread on a component. */
  texts: { label: string; description?: string; placeholder?: string }
  /** The node, with the labels of its options translated. */
  node: Node
  /** A validation message as it is shown. */
  message: (text: string | undefined, path?: string) => string | undefined
}

/**
 * The texts of a field as they are shown: what a slot sets wins and is used
 * as written; what comes from the schema goes through `useTranslate`.
 */
const useTexts = <Node extends FieldNode>({
  instance,
  node,
  overrides,
}: ViewProps<Node>): Texts<Node> => {
  const translate = instance.useTranslate()
  const { path } = node
  const fromSchema = (
    type: TextInfo['type'],
    text: string | undefined
  ): string | undefined =>
    text === undefined ? undefined : translate(text, { type, path })
  const description =
    overrides?.description ?? fromSchema('description', node.meta.description)
  const placeholder =
    overrides?.placeholder ?? fromSchema('placeholder', node.meta.placeholder)

  return {
    texts: {
      label: overrides?.label ?? translate(node.label, { type: 'label', path }),
      ...(description !== undefined && { description }),
      ...(placeholder !== undefined && { placeholder }),
    },
    node: useMemo(() => translated(node, translate), [node, translate]),
    message: (text, at = path) =>
      text === undefined
        ? undefined
        : translate(text, { type: 'error', path: at }),
  }
}

const componentFor = (
  { instance, node, path, overrides }: ViewProps,
  fallback: string
): AnyFieldComponent => {
  const fromMeta = node.meta.component
  const name =
    overrides?.component ?? (typeof fromMeta === 'string' ? fromMeta : fallback)
  const component = instance.components[name]

  if (!component) {
    throw new Error(
      `Unknown component "${name}" for field "${path}". Registered components: ${Object.keys(instance.components).join(', ')}. Pass it to createZodifyForms({ components: { ${name}: ... } }).`
    )
  }

  return component
}

/** The validation message stored at a path of React Hook Form's errors. */
const messageAt = (errors: unknown, path: string): string | undefined => {
  const message = (get(errors, path) as { message?: unknown } | undefined)
    ?.message

  return typeof message === 'string' ? message : undefined
}

/**
 * Tells the resolver that the messages of `path` have a place on screen.
 * Messages of every other path go to the form as a whole.
 */
const useShown = ({ shown }: Instance, path: string): void => {
  useEffect(() => {
    shown.set(path, (shown.get(path) ?? 0) + 1)

    return () => {
      const left = (shown.get(path) ?? 1) - 1

      if (left > 0) shown.set(path, left)
      else shown.delete(path)
    }
  }, [shown, path])
}

/**
 * The errors of the form, read by a group, an array or a row for its own
 * message (`<path>.root`). Messages of the fields inside change without
 * rendering the group: those fields listen for themselves.
 */
const useOwnErrors = (instance: Instance, path: string): unknown =>
  useFormState({
    control: instance.rhf.control,
    name: [path, `${path}.root`],
    exact: true,
  }).errors

/** Text that is the same for the same values. Files count by their facts. */
const signature = (value: unknown): string =>
  JSON.stringify(value, (_key, item: unknown) =>
    typeof Blob === 'function' && item instanceof Blob
      ? [(item as File).name, item.size, (item as File).lastModified]
      : item
  ) ?? ''

/**
 * Validates a group again when its values change while it shows a message
 * of its own. React Hook Form only does that for single fields and arrays.
 */
const useRevalidation = (
  instance: Instance,
  path: string,
  active: boolean
): void => {
  const { control, trigger, getValues } = instance.rhf
  const value = useWatch({ control, name: path, disabled: !active })
  const last = useRef<string | undefined>(undefined)

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the values of the group change
  useEffect(() => {
    if (!active) {
      last.current = undefined

      return
    }

    // `value` is a new object whenever the form reports anything, so the
    // values are compared by what they hold. The first look only remembers
    // them: validating at once would drop a message that came from the
    // server, which the schema knows nothing about.
    const now = signature(getValues(path))

    if (last.current !== undefined && last.current !== now) void trigger(path)

    last.current = now
  }, [value, active])
}

/** The value in a change: taken from the event of a native control. */
const changedValue = (change: unknown): unknown => {
  const target = (change as { target?: unknown } | null)?.target

  if (typeof target !== 'object' || target === null) return change

  const control = target as {
    type?: string
    checked?: boolean
    multiple?: boolean
    files?: Iterable<unknown> & { [index: number]: unknown }
    selectedOptions?: Iterable<{ value: string }>
    value?: unknown
  }

  if (control.type === 'checkbox') return control.checked
  if (control.type === 'file') {
    return control.multiple
      ? Array.from(control.files ?? [])
      : control.files?.[0]
  }
  if (control.multiple && control.selectedOptions) {
    return Array.from(control.selectedOptions, option => option.value)
  }

  return control.value
}

/** An element whose text a script can set. */
const isControl = (
  element: unknown
): element is HTMLInputElement | HTMLTextAreaElement =>
  typeof element === 'object' &&
  element !== null &&
  'value' in element &&
  'tagName' in element

/** Writes a value at a path; the root (`''`) is written key by key. */
const writeAt = (instance: Instance, path: string, value: unknown): void => {
  const options = { shouldDirty: true, shouldTouch: true }

  if (path) {
    instance.rhf.setValue(path, value, options)

    return
  }

  for (const [key, item] of Object.entries(value as FieldValues)) {
    instance.rhf.setValue(key, item, options)
  }
}

type TextNode = StringNode | NumberNode | DateNode

const isText = (node: FieldNode): node is TextNode =>
  node.kind === 'string' || node.kind === 'number' || node.kind === 'date'

/**
 * A string, number or date field. Its input is not controlled: React Hook
 * Form reads and writes the element, so typing renders nothing. The field
 * renders when its message changes, and on every change once its component
 * reads `field.value`, which is what a controlled component needs.
 */
function TextView(props: ViewProps<TextNode>): ReactNode {
  const { instance, node, path } = props
  const { rhf } = instance
  const id = useId()
  const { errors } = useFormState({
    control: rhf.control,
    name: path,
    exact: true,
  })
  const Component = componentFor(props, node.kind)
  const shown = useTexts(props)
  const registered = rhf.register(path)
  const element = useRef<unknown>(null)
  const readsValue = useRef(false)
  const [, render] = useReducer((count: number) => count + 1, 0)

  useShown(instance, path)

  useEffect(
    () =>
      rhf.subscribe({
        name: path,
        exact: true,
        formState: { values: true },
        callback: () => {
          if (readsValue.current) render()
        },
      }),
    [rhf, path]
  )

  const control = {
    name: path,
    onChange: (change: unknown): void => {
      const value = changedValue(change)

      // A value that did not come from the input has to be shown by it.
      if (change === value && isControl(element.current)) {
        element.current.value = value === undefined ? '' : String(value)
      }

      void registered.onChange({
        target: { name: path, value },
        type: 'change',
      })
    },
    onBlur: (): void =>
      void registered.onBlur({
        target: { name: path, value: rhf.getValues(path) },
        type: 'blur',
      }),
    ref: (control: unknown): void => {
      element.current = control
      registered.ref(control as HTMLInputElement | null)
    },
  }

  const text = (): unknown => (rhf.getValues(path) as unknown) ?? ''

  const field = Object.defineProperties(control, {
    // Not enumerable: `<input {...field} />` must not get a `value`, which
    // would make the input controlled.
    value: {
      enumerable: false,
      get: () => {
        readsValue.current = true

        return text()
      },
    },
    // What the input starts with. Without it, HTML rendered on the server
    // has empty inputs. A component that reads `value` is controlled, and
    // React does not accept both.
    defaultValue: {
      enumerable: true,
      get: () => (readsValue.current ? undefined : text()),
    },
  }) as FieldControl<string>

  return (
    <Component
      {...shown.texts}
      field={field}
      id={id}
      required={node.required}
      error={shown.message(messageAt(errors, path))}
      node={shown.node}
    />
  )
}

type FileInput = { type: 'file'; files: FileList | null; value: string }

const isFileInput = (element: unknown): element is FileInput =>
  isControl(element) && (element as { type?: string }).type === 'file'

/**
 * Keeps a file input in step with the form. A browser lets a script empty
 * such an input or hand it a file, and nothing else, so the input is not
 * controlled the React way. Without this it would go on showing a file
 * that a reset, a removed row or another variant has taken away.
 *
 * @returns The `ref` to give the component, which also remembers the input.
 */
const useFileInput = (
  node: FieldNode,
  value: unknown,
  ref: (element: unknown) => void
): ((element: unknown) => void) => {
  const element = useRef<unknown>(null)
  const active = node.kind === 'file'

  useEffect(() => {
    const input = element.current

    if (!active || !isFileInput(input)) return

    const shown = input.files?.[0]

    if (shown === value || (shown === undefined && value === undefined)) return

    if (value instanceof File && typeof DataTransfer === 'function') {
      const transfer = new DataTransfer()

      transfer.items.add(value)
      input.files = transfer.files
    } else {
      input.value = ''
    }
  }, [active, value])

  return useCallback(
    (control: unknown) => {
      element.current = control
      ref(control)
    },
    [ref]
  )
}

/** A checkbox, a select, a file input: a control that holds a chosen value. */
function ChoiceView(
  props: ViewProps<BooleanNode | EnumNode | FileNode> & {
    /** Replaces writing the value to the form, for discriminators. */
    onChoose?: (value: unknown) => void
  }
): ReactNode {
  const { instance, node, path } = props
  const id = useId()
  const { field, fieldState } = useController({
    control: instance.rhf.control,
    name: path,
  })
  const Component = componentFor(props, node.kind)
  const shown = useTexts(props)
  const ref = useFileInput(node, field.value, field.ref)

  useShown(instance, path)

  const onChange = (change: unknown): void => {
    const changed = changedValue(change)
    const next = node.kind === 'enum' ? matchOption(node, changed) : changed

    if (props.onChoose) props.onChoose(next)
    else field.onChange(next)
  }

  return (
    <Component
      {...shown.texts}
      field={{
        name: field.name,
        value: node.kind === 'boolean' ? field.value === true : field.value,
        onChange,
        onBlur: field.onBlur,
        ref,
      }}
      id={id}
      required={node.required}
      error={shown.message(fieldState.error?.message)}
      node={shown.node}
    />
  )
}

function LeafView(
  props: ViewProps<LeafNode> & { onChoose?: (value: unknown) => void }
): ReactNode {
  const { node, onChoose, ...rest } = props

  return isText(node) ? (
    <TextView {...rest} node={node} />
  ) : (
    <ChoiceView {...rest} node={node} onChoose={onChoose} />
  )
}

/** An array of enums: one control that holds the selected values. */
function MultiselectView(props: ViewProps<ArrayNode>): ReactNode {
  const { instance, node, path } = props
  const id = useId()
  const { field } = useController({ control: instance.rhf.control, name: path })
  const { errors } = useFormState({ control: instance.rhf.control, name: path })
  const Component = componentFor(props, 'multiselect')
  const element = node.element as EnumNode
  const shown = useTexts(props)

  useShown(instance, path)

  const onChange = (change: unknown): void => {
    const changed = changedValue(change)

    field.onChange(
      Array.isArray(changed)
        ? changed.map(item => matchOption(element, item))
        : []
    )
  }

  return (
    <Component
      {...shown.texts}
      field={{
        name: field.name,
        value: Array.isArray(field.value) ? field.value : [],
        onChange,
        onBlur: field.onBlur,
        ref: field.ref,
      }}
      id={id}
      required={node.required}
      error={shown.message(
        messageAt(errors, `${path}.root`) ?? messageAt(errors, path)
      )}
      node={shown.node}
    />
  )
}

/** One item of an array of plain values, such as a list of strings. */
function ItemView(
  props: ViewProps<LeafNode> & {
    value: unknown
    position: number
    onChange: (value: unknown) => void
    onBlur: () => void
    /** Hands over the control of the item, for focus on a message. */
    onElement: (element: unknown) => void
  }
): ReactNode {
  const { instance, node, path } = props
  const id = useId()
  const { errors } = useFormState({ control: instance.rhf.control, name: path })
  const Component = componentFor(props, node.kind)
  const shown = useTexts(props)
  const { label, ...rest } = shown.texts
  const ref = useFileInput(node, props.value, props.onElement)

  useShown(instance, path)

  const value =
    node.kind === 'boolean'
      ? props.value === true
      : node.kind === 'enum' || node.kind === 'file'
        ? props.value
        : (props.value ?? '')

  return (
    <Component
      {...rest}
      label={`${label} ${props.position}`}
      field={{
        name: path,
        value,
        onChange: (change: unknown) => {
          const changed = changedValue(change)

          props.onChange(
            node.kind === 'enum' ? matchOption(node, changed) : changed
          )
        },
        onBlur: props.onBlur,
        ref,
      }}
      id={id}
      required={node.required}
      error={shown.message(messageAt(errors, path))}
      node={shown.node}
    />
  )
}

/** An array of plain values: the array is one value of the form. */
function ValueArrayView(props: ViewProps<ArrayNode>): ReactNode {
  const { instance, node, path } = props
  const { field } = useController({ control: instance.rhf.control, name: path })
  const { errors } = useFormState({ control: instance.rhf.control, name: path })
  const items: unknown[] = Array.isArray(field.value) ? field.value : []
  const element = node.element as LeafNode
  const Layout = instance.layout.array
  const shown = useTexts(props)
  const controls = useRef(new Map<number, unknown>())

  useShown(instance, path)

  // The array is one field to React Hook Form. When it is invalid, focus
  // goes to the first item with a message, or to the first item. Handed
  // over after every render: a reset makes React Hook Form forget it.
  useEffect(() => {
    field.ref({
      focus: () => {
        const positions = [...controls.current.keys()].sort((a, b) => a - b)
        const invalid = positions.find(
          position => instance.rhf.getFieldState(joinPath(path, position)).error
        )
        const control = controls.current.get(invalid ?? positions[0] ?? 0) as
          | { focus?: () => void }
          | undefined

        control?.focus?.()
      },
    })
  })

  // One function per position, kept between renders, so that React does
  // not detach and attach every control on every render.
  const setters = useRef(new Map<number, (control: unknown) => void>())
  const setControl = (index: number): ((control: unknown) => void) => {
    let setter = setters.current.get(index)

    if (!setter) {
      setter = control => {
        if (control) controls.current.set(index, control)
        else controls.current.delete(index)
      }
      setters.current.set(index, setter)
    }

    return setter
  }

  const rows: ArrayRow[] = items.map((item, index) => ({
    // Items have no identity besides their position.
    key: String(index),
    index,
    remove: () => field.onChange(items.filter((_item, at) => at !== index)),
    children: (
      <ItemView
        instance={instance}
        node={element}
        path={joinPath(path, index)}
        value={item}
        position={index + 1}
        onChange={next =>
          field.onChange(items.map((old, at) => (at === index ? next : old)))
        }
        onBlur={field.onBlur}
        onElement={setControl(index)}
      />
    ),
  }))

  return (
    <Layout
      {...shown.texts}
      error={shown.message(messageAt(errors, `${path}.root`))}
      node={node}
      rows={rows}
      append={() => field.onChange([...items, formValues(element)])}
    />
  )
}

/** What a function that lays out a row is called with. */
type Row = {
  index: number
  /** Concrete path of the row, such as `guests.0`. */
  path: string
  remove: () => void
}

/** An array of objects (or unions): rows are tracked by React Hook Form. */
function RowArrayView(
  props: ViewProps<ArrayNode> & {
    /** Lays out a row by hand, in place of all its fields in schema order. */
    renderRow?: ((row: Row) => ReactNode) | undefined
  }
): ReactNode {
  const { instance, node, path, renderRow } = props
  const { fields, append, remove } = useFieldArray({
    control: instance.rhf.control,
    name: path,
  })
  const errors = useOwnErrors(instance, path)
  const Layout = instance.layout.array
  const shown = useTexts(props)

  const rows: ArrayRow[] = fields.map((row, index) => ({
    key: row.id,
    index,
    remove: () => remove(index),
    error: shown.message(
      messageAt(errors, `${joinPath(path, index)}.root`),
      node.element.path
    ),
    children: (
      <>
        <Shown instance={instance} path={joinPath(path, index)} />
        {renderRow ? (
          renderRow({
            index,
            path: joinPath(path, index),
            remove: () => remove(index),
          })
        ) : (
          <Contents
            instance={instance}
            node={node.element as ObjectNode | UnionNode}
            path={joinPath(path, index)}
          />
        )}
      </>
    ),
  }))

  useShown(instance, path)
  useRevalidation(
    instance,
    path,
    rows.some(row => row.error !== undefined)
  )

  return (
    <Layout
      {...shown.texts}
      error={shown.message(messageAt(errors, `${path}.root`))}
      node={node}
      rows={rows}
      append={() => append(formValues(node.element) as FieldValues)}
    />
  )
}

/** Marks a path as shown for as long as it is rendered. */
function Shown(props: { instance: Instance; path: string }): ReactNode {
  useShown(props.instance, props.path)

  return null
}

type Filter = (key: string) => boolean

/**
 * The part of the state of a union that survives a change of variant: the
 * fields that the old and the new variant both have, described the same
 * way. A field that only shares its key, such as `value` being an e-mail in
 * one variant and a phone number in the other, starts empty.
 */
const sharedValues = (
  node: UnionNode,
  state: unknown,
  next: unknown
): Record<string, unknown> => {
  const { discriminator, variants } = node
  const record = (state ?? {}) as Record<string, unknown>
  const variantOf = (value: unknown) =>
    variants.find(
      variant => variant.value === matchOption(discriminator, value)
    )
  const before = variantOf(record[discriminator.key])
  const after = variantOf(next)
  const fields = new Map(before?.fields.map(field => [field.key, field]))
  // Defaults are left out: reading one may compute a new value, and two
  // fields that differ in nothing else are the same field to a person.
  const describe = (field: FieldNode): string =>
    JSON.stringify(field, (key, value: unknown) =>
      key === 'defaultValue' ? undefined : value
    )
  const isShared = (field: FieldNode): boolean => {
    const other = fields.get(field.key)

    return (
      other !== undefined &&
      (other === field || describe(other) === describe(field))
    )
  }
  const hidden = new Set(before?.hiddenKeys)
  const keys = [
    ...(after?.fields ?? []).filter(isShared).map(field => field.key),
    ...(after?.hiddenKeys ?? []).filter(key => hidden.has(key)),
  ]

  return Object.fromEntries(keys.map(key => [key, record[key]]))
}

/** The field that selects the variant of a union. */
function DiscriminatorView(
  props: ViewProps<UnionNode> & { overrides?: Overrides | undefined }
): ReactNode {
  const { instance, node, path } = props
  const { discriminator } = node
  // A choice between true and false is a checkbox, not a list of options.
  const isYesNo = discriminator.options.every(
    option => typeof option.value === 'boolean'
  )
  const { options: _options, ...base } = discriminator
  const checkbox: BooleanNode = { ...base, kind: 'boolean' }

  return (
    <LeafView
      instance={instance}
      node={isYesNo ? checkbox : discriminator}
      path={joinPath(path, discriminator.key)}
      overrides={props.overrides}
      // Choosing a variant replaces the whole value of the union, so fields
      // of the previous variant start fresh, without its messages. What both
      // variants have stays as it was filled in.
      onChoose={next => {
        const state: unknown = path
          ? instance.rhf.getValues(path)
          : instance.rhf.getValues()

        const shared = sharedValues(node, state, next)
        // A shared field keeps its value, so it keeps its message too.
        const invalid = Object.keys(shared)
          .map(key => joinPath(path, key))
          .filter(name => instance.rhf.getFieldState(name).invalid)

        writeAt(
          instance,
          path,
          formValues(node, { ...shared, [discriminator.key]: next })
        )
        instance.rhf.clearErrors(path || undefined)

        if (invalid.length > 0) void instance.rhf.trigger(invalid)
      }}
    />
  )
}

function UnionContents(
  props: ViewProps<UnionNode> & { filter?: Filter | undefined }
): ReactNode {
  const { instance, node, path, filter = () => true } = props
  const { discriminator, variants } = node
  const selected = useWatch({
    control: instance.rhf.control,
    name: joinPath(path, discriminator.key),
  })
  const variant = variants.find(
    ({ value }) => value === matchOption(discriminator, selected)
  )

  return (
    <>
      {filter(discriminator.key) ? (
        <DiscriminatorView instance={instance} node={node} path={path} />
      ) : null}
      {(variant?.fields ?? [])
        .filter(field => filter(field.key))
        .map(field => (
          <NodeView
            key={field.key}
            instance={instance}
            node={field}
            path={joinPath(path, field.key)}
          />
        ))}
    </>
  )
}

/** The fields inside an object or a union, without a wrapper around them. */
function Contents(
  props: ViewProps<ObjectNode | UnionNode> & { filter?: Filter | undefined }
): ReactNode {
  const { instance, node, path, filter = () => true } = props

  if (node.kind === 'union') {
    return (
      <UnionContents
        instance={instance}
        node={node}
        path={path}
        filter={filter}
      />
    )
  }

  return node.fields
    .filter(field => filter(field.key))
    .map(field => (
      <NodeView
        key={field.key}
        instance={instance}
        node={field}
        path={joinPath(path, field.key)}
      />
    ))
}

/** A nested object or union, inside the layout component for groups. */
function GroupView(props: ViewProps<ObjectNode | UnionNode>): ReactNode {
  const { instance, node, path } = props
  const errors = useOwnErrors(instance, path)
  const error = messageAt(errors, `${path}.root`)
  const Layout = instance.layout.object
  const shown = useTexts(props)

  useShown(instance, path)
  useRevalidation(instance, path, error !== undefined)

  return (
    <Layout {...shown.texts} error={shown.message(error)} node={node}>
      <Contents instance={instance} node={node} path={path} />
    </Layout>
  )
}

/** Renders any field node with the form's components. */
function NodeView(props: ViewProps): ReactNode {
  const { instance, node, path, overrides } = props

  switch (node.kind) {
    case 'object':
    case 'union':
      return (
        <GroupView
          instance={instance}
          node={node}
          path={path}
          overrides={overrides}
        />
      )
    case 'array': {
      const { kind } = node.element
      const View =
        kind === 'enum'
          ? MultiselectView
          : kind === 'object' || kind === 'union'
            ? RowArrayView
            : ValueArrayView

      return (
        <View
          instance={instance}
          node={node}
          path={path}
          overrides={overrides}
        />
      )
    }
    default:
      return (
        <LeafView
          instance={instance}
          node={node}
          path={path}
          overrides={overrides}
        />
      )
  }
}

export type { Instance, Overrides, Row }
export { Contents, DiscriminatorView, NodeView, RowArrayView, untranslated }
