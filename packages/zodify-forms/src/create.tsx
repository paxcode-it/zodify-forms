import { memo, type ReactNode, useMemo, useState } from 'react'
import {
  type FieldValues,
  useFormState,
  useForm as useReactHookForm,
  useWatch,
} from 'react-hook-form'
import type * as z4 from 'zod/v4/core'
import { describeSchema, type FieldNode, formValues } from 'zod-to-fields'

import { htmlComponents, htmlLayout } from '@/html'
import { joinPath, type Located, locate, topLevelKeys } from '@/paths'
import {
  Contents,
  DiscriminatorView,
  type Instance,
  NodeView,
  type Overrides,
  type Row,
  RowArrayView,
  untranslated,
} from '@/render'
import { createResolver, placeMessages } from '@/resolver'
import type {
  AnyFieldComponent,
  FieldComponents,
  FormApi,
  FormProps,
  LayoutComponents,
  RootSlotProps,
  Translate,
  UseFormOptions,
  ZodifyForms,
} from '@/types'

/** Rejects the shapes that describe fine but cannot be rendered. */
const assertRenderable = (node: FieldNode, path = ''): void => {
  if (node.key === 'root') {
    throw new Error(
      `Unsupported field name "${node.path}": React Hook Form keeps the message of a group under "root". Rename the field, or leave it out with .meta({ hidden: true }).`
    )
  }

  if (node.kind === 'array') {
    if (node.element.kind === 'array') {
      throw new Error(
        `Unsupported field "${node.path}": an array of arrays cannot be rendered. Wrap the inner array in an object, or leave the field out with .meta({ hidden: true }).`
      )
    }

    assertRenderable(node.element, path)
  }

  if (node.kind === 'object') {
    for (const field of node.fields) assertRenderable(field, path)
  }

  if (node.kind === 'union') {
    assertRenderable(node.discriminator, path)

    for (const { fields } of node.variants) {
      for (const field of fields) assertRenderable(field, path)
    }
  }
}

/** A DOM event or a React synthetic event. */
const isEvent = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  ('nativeEvent' in value ||
    (typeof Event === 'function' && value instanceof Event))

/**
 * Shows the messages that `onSubmit` returned, next to their fields. The
 * first field with a message takes focus.
 */
const showMessages = (instance: Instance, result: unknown): void => {
  const errors = (result as { errors?: unknown } | null | undefined)?.errors

  if (typeof errors !== 'object' || errors === null) return

  const placed = placeMessages(instance, errors as Record<string, unknown>)

  for (const [index, [target, message]] of placed.entries()) {
    instance.rhf.setError(
      target,
      { type: 'server', message },
      { shouldFocus: index === 0 }
    )
  }
}

function RootView({
  instance,
  onSubmit,
  children,
  ...rest
}: RootSlotProps<z4.$ZodType> & { instance: Instance }): ReactNode {
  return (
    <form
      noValidate
      {...rest}
      onSubmit={instance.rhf.handleSubmit(async values =>
        showMessages(instance, await onSubmit(values))
      )}
    >
      {children}
    </form>
  )
}

/**
 * The node of a field by its name, or `null` while the field belongs to a
 * variant that is not selected.
 */
const useLocated = (instance: Instance, name: string): Located | null => {
  const { root } = instance
  // Which discriminators decide whether this field exists right now.
  const { guards } = locate(root, name)
  const paths = guards.map(guard => guard.path)
  const selected = useWatch({ control: instance.rhf.control, name: paths })
  const { found } = locate(
    root,
    name,
    path => selected[paths.indexOf(path)] as unknown
  )

  if (!found && !locate(root, name).found) {
    throw new Error(
      `Unknown field "${name}". Fields of this form: ${topLevelKeys(root).join(', ')}. Use a dot path for nested fields, such as "address.city" or "tags.0.name".`
    )
  }

  return found ?? null
}

function FieldView({
  instance,
  name,
  ...overrides
}: Overrides & { instance: Instance; name: string }): ReactNode {
  const found = useLocated(instance, name)

  if (!found) return null

  if (found.discriminatorOf) {
    return (
      <DiscriminatorView
        instance={instance}
        node={found.discriminatorOf.union}
        path={found.discriminatorOf.path}
        overrides={overrides}
      />
    )
  }

  return (
    <NodeView
      instance={instance}
      node={found.node}
      path={name}
      overrides={overrides}
    />
  )
}

function ArrayView({
  instance,
  name,
  children,
  ...overrides
}: Overrides & {
  instance: Instance
  name: string
  children: (row: Row) => ReactNode
}): ReactNode {
  const found = useLocated(instance, name)

  if (!found) return null

  const { node } = found
  const rows =
    node.kind === 'array' &&
    (node.element.kind === 'object' || node.element.kind === 'union')

  if (!rows) {
    // In a union, another variant may have rows under this name. The
    // selected one does not, so there is nothing to lay out right now.
    if (locate(instance.root, name).guards.length > 0) return null

    const actual =
      node.kind === 'array'
        ? `an array of ${node.element.kind}`
        : `of kind ${node.kind}`

    throw new Error(
      `form.Array needs an array of objects, but "${name}" is ${actual}. Render it with <form.Field name="${name}" />.`
    )
  }

  return (
    <RowArrayView
      instance={instance}
      node={node}
      path={name}
      overrides={overrides}
      renderRow={children}
    />
  )
}

function FieldsView({
  instance,
  only,
  except,
}: {
  instance: Instance
  only?: string[] | undefined
  except?: string[] | undefined
}): ReactNode {
  return (
    <Contents
      instance={instance}
      node={instance.root}
      path=''
      filter={key =>
        (only ? only.includes(key) : true) && !except?.includes(key)
      }
    />
  )
}

function FormErrorView({ instance }: { instance: Instance }): ReactNode {
  const { errors } = useFormState({ control: instance.rhf.control })
  const translate = instance.useTranslate()
  const message = errors.root?.message
  const orphan = instance.orphan.current
  const Layout = instance.layout.formError

  if (!message) return null

  // A message about a field that is not on screen is made of its label
  // and its message, which are translated as they would be in the field.
  const text =
    orphan && orphan.text === message
      ? `${translate(orphan.label, { type: 'label', path: orphan.path })}: ${translate(orphan.message, { type: 'error', path: orphan.path })}`
      : translate(message, { type: 'error', path: '' })

  return <Layout message={text} />
}

function SubmitView({
  instance,
  children,
}: {
  instance: Instance
  children?: ReactNode
}): ReactNode {
  const { isSubmitting } = useFormState({ control: instance.rhf.control })
  const Layout = instance.layout.submit

  return <Layout submitting={isSubmitting}>{children ?? 'Submit'}</Layout>
}

/** The same items in the same order, or both left out. */
const sameList = (a: string[] | undefined, b: string[] | undefined): boolean =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.length === b.length &&
    a.every((item, index) => item === b[index]))

type FieldsProps = {
  only?: string[] | undefined
  except?: string[] | undefined
}

/**
 * The slot components of one form. `useForm` calls this once per form and
 * keeps the result, so the components keep their identity between renders.
 *
 * The slots are memoized: when the component that owns the form renders
 * again, fields whose props did not change are left alone. A field renders
 * when its own value, state or message changes.
 */
const createApi = (instance: Instance): FormApi<z4.$ZodType, string> => {
  // biome-ignore lint/correctness/noComponentHookFactories: created once per form, from a state initializer
  const Field = memo((props: Overrides & { name: string }) => (
    <FieldView instance={instance} {...props} />
  ))
  // `only` and `except` are usually written inline, as a new array on every
  // render, so they are compared by what they list.
  // biome-ignore lint/correctness/noComponentHookFactories: created once per form, from a state initializer
  const Fields = memo(
    (props: FieldsProps) => <FieldsView instance={instance} {...props} />,
    (before, after) =>
      sameList(before.only, after.only) && sameList(before.except, after.except)
  )
  // The `Field` of a row: one component per row path, kept for as long as
  // the form lives. It is bound to its row and not to the place it is
  // rendered in, so the field of an outer row works inside an inner array.
  type RowField = (props: Overrides & { name: string }) => ReactNode
  const rowFields = new Map<string, RowField>()
  const rowField = (rowPath: string): RowField => {
    let Component = rowFields.get(rowPath)

    if (!Component) {
      Component = memo((props: Overrides & { name: string }) => (
        <FieldView
          instance={instance}
          {...props}
          name={joinPath(rowPath, props.name)}
        />
      )) as unknown as RowField
      rowFields.set(rowPath, Component)
    }

    return Component
  }
  // Not memoized: the function that lays out a row is new on every render.
  // biome-ignore lint/correctness/noComponentHookFactories: created once per form, from a state initializer
  const Rows = (
    props: Overrides & { name: string; children: (row: never) => ReactNode }
  ): ReactNode => (
    <ArrayView instance={instance} {...props}>
      {({ index, path, remove }) =>
        props.children({ index, remove, Field: rowField(path) } as never)
      }
    </ArrayView>
  )
  // biome-ignore lint/correctness/noComponentHookFactories: created once per form, from a state initializer
  const FormError = memo(() => <FormErrorView instance={instance} />)
  // biome-ignore lint/correctness/noComponentHookFactories: created once per form, from a state initializer
  const Submit = memo((props: { children?: ReactNode }) => (
    <SubmitView instance={instance} {...props} />
  ))

  return {
    Root: props => <RootView instance={instance} {...props} />,
    // A memoized component is used like any other; the types of the slots
    // describe how they are called.
    Field: Field as unknown as FormApi<z4.$ZodType, string>['Field'],
    Fields: Fields as unknown as FormApi<z4.$ZodType, string>['Fields'],
    Array: Rows as unknown as FormApi<z4.$ZodType, string>['Array'],
    FormError: FormError as unknown as FormApi<
      z4.$ZodType,
      string
    >['FormError'],
    Submit: Submit as unknown as FormApi<z4.$ZodType, string>['Submit'],
    reset: values =>
      // `onClick={form.reset}` passes the click event, which is not a record.
      values === undefined || isEvent(values)
        ? instance.rhf.reset()
        : instance.rhf.reset(
            formValues(instance.schema, values) as FieldValues
          ),
    rhf: instance.rhf,
  }
}

interface ZodifyFormsOptions<Extra extends Record<string, AnyFieldComponent>> {
  /**
   * Your field components. Kinds you leave out use plain HTML. Extra names
   * are selected per field with `.meta({ component: 'name' })` or the
   * `component` prop of a slot.
   */
  components?: Partial<FieldComponents> & Extra
  /** The components around fields. Parts you leave out use plain HTML. */
  layout?: Partial<LayoutComponents>
  /**
   * Message for a required field that was left empty. Default: `'Required'`.
   * A message set on the schema (`z.string({ error: '...' })`) wins.
   */
  requiredMessage?: string
  /**
   * A hook that returns the function to translate the texts that come from
   * the schema: labels, descriptions, placeholders, labels of options and
   * validation messages. It is called in every field, so it may use
   * context, such as the `useTranslations` of an i18n library. Texts set
   * on a slot (`<form.Field label="..." />`) are used as written.
   *
   * @example
   * createZodifyForms({
   *   useTranslate: () => {
   *     const t = useTranslations('forms')
   *
   *     // "label.address.city", "option.role.admin", "error.email"
   *     return (text, { type, path, value }) => {
   *       const key = [type, path, value].filter(part => part !== undefined).join('.')
   *
   *       return t.has(key) ? t(key) : text
   *     }
   *   },
   * })
   */
  useTranslate?: () => Translate
}

/**
 * Binds your components once, and returns `Form` and `useForm` that render
 * any Zod schema with them.
 *
 * @example
 * // forms.ts
 * export const { Form, useForm } = createZodifyForms({
 *   components: { string: TextField, enum: SelectField, textarea: Textarea },
 *   layout: { submit: SubmitButton },
 * })
 *
 * // SignUp.tsx
 * const schema = z.object({
 *   email: z.email(),
 *   bio: z.string().optional().meta({ component: 'textarea' }),
 * })
 *
 * <Form schema={schema} onSubmit={values => save(values)} />
 */
const createZodifyForms = <
  Extra extends Record<string, AnyFieldComponent> = Record<never, never>,
>(
  options: ZodifyFormsOptions<Extra> = {}
): ZodifyForms<(keyof FieldComponents | keyof Extra) & string> => {
  type Names = (keyof FieldComponents | keyof Extra) & string

  const components = {
    ...htmlComponents,
    ...options.components,
  } as Record<Names, AnyFieldComponent>
  const layout: LayoutComponents = { ...htmlLayout, ...options.layout }
  const useTranslate = options.useTranslate ?? (() => untranslated)

  // biome-ignore lint/correctness/noComponentHookFactories: createZodifyForms runs once, at module level
  const useForm = <Schema extends z4.$ZodType>({
    schema,
    defaultValues,
  }: UseFormOptions<Schema>): FormApi<Schema, Names> => {
    const root = useMemo(() => {
      const described = describeSchema(schema)

      assertRenderable(described)

      return described
    }, [schema])
    // A schema written inline is a new object on every render, so the
    // resolver and the slots read the latest one from here. The values of
    // the form are not rebuilt: for another form, render with another `key`.
    const [source] = useState(() => ({
      schema: schema as z4.$ZodType,
      root,
      requiredMessage: options.requiredMessage,
      shown: new Map<string, number>(),
      orphan: {},
    }))

    source.schema = schema
    source.root = root

    const rhf = useReactHookForm<FieldValues>({
      defaultValues: useState(() => formValues(schema, defaultValues))[0],
      resolver: useState(() => createResolver(source))[0],
    })

    const [api] = useState(() => {
      const instance: Instance = {
        get schema() {
          return source.schema
        },
        get root() {
          return source.root
        },
        rhf,
        components,
        layout,
        shown: source.shown,
        orphan: source.orphan,
        useTranslate,
      }

      return createApi(instance)
    })

    return api as unknown as FormApi<Schema, Names>
  }

  // biome-ignore lint/correctness/noComponentHookFactories: createZodifyForms runs once, at module level
  const Form = <Schema extends z4.$ZodType>({
    schema,
    defaultValues,
    onSubmit,
    children,
    ...rest
  }: FormProps<Schema>): ReactNode => {
    const form = useForm({ schema, defaultValues })

    return (
      <form.Root {...rest} onSubmit={onSubmit}>
        <form.Fields />
        <form.FormError />
        <form.Submit>{children}</form.Submit>
      </form.Root>
    )
  }

  return { Form, useForm, components }
}

export type { ZodifyFormsOptions }
export { createZodifyForms }
