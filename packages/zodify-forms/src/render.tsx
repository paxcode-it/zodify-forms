import { type ReactNode, useEffect, useId, useReducer, useRef } from 'react'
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
  formValues,
  type LeafNode,
  type NumberNode,
  type ObjectNode,
  type StringNode,
  type UnionNode,
} from 'zod-to-fields'

import { joinPath, matchOption } from '@/paths'
import type {
  AnyFieldComponent,
  ArrayRow,
  FieldControl,
  FieldOverrides,
  LayoutComponents,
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
}

type Overrides = FieldOverrides<string>

type ViewProps<Node extends FieldNode = FieldNode> = {
  instance: Instance
  node: Node
  /** Concrete dot path, with row indexes in place of `*`. */
  path: string
  overrides?: Overrides | undefined
}

/** Label, description and placeholder, with the slot's overrides applied. */
const texts = (
  node: FieldNode,
  overrides: Overrides | undefined
): { label: string; description?: string; placeholder?: string } => {
  const description = overrides?.description ?? node.meta.description
  const placeholder = overrides?.placeholder ?? node.meta.placeholder

  return {
    label: overrides?.label ?? node.label,
    ...(description !== undefined && { description }),
    ...(placeholder !== undefined && { placeholder }),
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

/**
 * Validates a group again when its values change while it shows a message
 * of its own. React Hook Form only does that for single fields and arrays.
 */
const useRevalidation = (
  instance: Instance,
  path: string,
  active: boolean
): void => {
  const { control, trigger } = instance.rhf
  const value = useWatch({ control, name: path, disabled: !active })

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the values of the group change
  useEffect(() => {
    if (active) void trigger(path)
  }, [value])
}

/** The value in a change: taken from the event of a native control. */
const changedValue = (change: unknown): unknown => {
  const target = (change as { target?: unknown } | null)?.target

  if (typeof target !== 'object' || target === null) return change

  const control = target as {
    type?: string
    checked?: boolean
    multiple?: boolean
    selectedOptions?: Iterable<{ value: string }>
    value?: unknown
  }

  if (control.type === 'checkbox') return control.checked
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

  // `value` is not enumerable: `<input {...field} />` must not get one,
  // which would make the input controlled.
  const field = Object.defineProperty(control, 'value', {
    enumerable: false,
    get: () => {
      readsValue.current = true

      return (rhf.getValues(path) as unknown) ?? ''
    },
  }) as FieldControl<string>

  return (
    <Component
      {...texts(node, props.overrides)}
      field={field}
      id={id}
      required={node.required}
      error={messageAt(errors, path)}
      node={node}
    />
  )
}

/** A checkbox, a select or another control that shows a chosen value. */
function ChoiceView(
  props: ViewProps<BooleanNode | EnumNode> & {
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

  useShown(instance, path)

  const onChange = (change: unknown): void => {
    const changed = changedValue(change)
    const next = node.kind === 'enum' ? matchOption(node, changed) : changed

    if (props.onChoose) props.onChoose(next)
    else field.onChange(next)
  }

  return (
    <Component
      {...texts(node, props.overrides)}
      field={{
        name: field.name,
        value: node.kind === 'boolean' ? field.value === true : field.value,
        onChange,
        onBlur: field.onBlur,
        ref: field.ref,
      }}
      id={id}
      required={node.required}
      error={fieldState.error?.message}
      node={node}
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
      {...texts(node, props.overrides)}
      field={{
        name: field.name,
        value: Array.isArray(field.value) ? field.value : [],
        onChange,
        onBlur: field.onBlur,
        ref: field.ref,
      }}
      id={id}
      required={node.required}
      error={messageAt(errors, `${path}.root`) ?? messageAt(errors, path)}
      node={node}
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
  }
): ReactNode {
  const { instance, node, path } = props
  const id = useId()
  const { errors } = useFormState({ control: instance.rhf.control, name: path })
  const Component = componentFor(props, node.kind)
  const { label, ...rest } = texts(node, props.overrides)

  useShown(instance, path)

  const value =
    node.kind === 'boolean'
      ? props.value === true
      : node.kind === 'enum'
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
        ref: () => {},
      }}
      id={id}
      required={node.required}
      error={messageAt(errors, path)}
      node={node}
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

  useShown(instance, path)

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
      />
    ),
  }))

  return (
    <Layout
      {...texts(node, props.overrides)}
      error={messageAt(errors, `${path}.root`)}
      node={node}
      rows={rows}
      append={() => field.onChange([...items, formValues(element)])}
    />
  )
}

/** An array of objects (or unions): rows are tracked by React Hook Form. */
function RowArrayView(props: ViewProps<ArrayNode>): ReactNode {
  const { instance, node, path } = props
  const { fields, append, remove } = useFieldArray({
    control: instance.rhf.control,
    name: path,
  })
  const errors = useOwnErrors(instance, path)
  const Layout = instance.layout.array

  const rows: ArrayRow[] = fields.map((row, index) => ({
    key: row.id,
    index,
    remove: () => remove(index),
    error: messageAt(errors, `${joinPath(path, index)}.root`),
    children: (
      <>
        <Shown instance={instance} path={joinPath(path, index)} />
        <Contents
          instance={instance}
          node={node.element as ObjectNode | UnionNode}
          path={joinPath(path, index)}
        />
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
      {...texts(node, props.overrides)}
      error={messageAt(errors, `${path}.root`)}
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
      // of the previous variant start fresh, without its messages.
      onChoose={next => {
        writeAt(instance, path, formValues(node, { [discriminator.key]: next }))
        instance.rhf.clearErrors(path || undefined)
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
  const { instance, node, path, overrides } = props
  const errors = useOwnErrors(instance, path)
  const error = messageAt(errors, `${path}.root`)
  const Layout = instance.layout.object

  useShown(instance, path)
  useRevalidation(instance, path, error !== undefined)

  return (
    <Layout {...texts(node, overrides)} error={error} node={node}>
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

export type { Instance, Overrides }
export { Contents, DiscriminatorView, NodeView }
