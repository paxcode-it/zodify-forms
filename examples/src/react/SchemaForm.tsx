/**
 * A form generated from a Zod schema with React.
 *
 * `describeSchema` turns the schema into field nodes, `Field` renders one
 * node (and its children), and `SchemaForm` owns the state and validates
 * with the same schema on submit.
 */
import {
  type ReactNode,
  type SubmitEvent,
  useId,
  useMemo,
  useState,
} from 'react'
import type { ZodType } from 'zod'
import {
  describeSchema,
  type FieldNode,
  formValues,
  parseFormValues,
} from 'zod-to-fields'
import {
  type Form,
  getAt,
  inputType,
  joinPath,
  setAt,
} from '../shared/form-state'

type FieldProps = { node: FieldNode; path: string; form: Form }

function Fields({
  fields,
  path,
  form,
}: {
  fields: FieldNode[]
  path: string
  form: Form
}): ReactNode {
  return fields.map(field => (
    <Field
      key={field.key}
      node={field}
      path={joinPath(path, field.key)}
      form={form}
    />
  ))
}

function Field({ node, path, form }: FieldProps): ReactNode {
  const id = useId()
  const value = getAt(form.state, path)
  const error = form.errors[path]
  const alert = error ? <p role='alert'>{error}</p> : null

  switch (node.kind) {
    case 'object':
      return (
        <fieldset>
          {node.label ? <legend>{node.label}</legend> : null}
          <Fields fields={node.fields} path={path} form={form} />
        </fieldset>
      )

    case 'union': {
      const discriminatorPath = joinPath(path, node.discriminator.key)
      const selected = getAt(form.state, discriminatorPath)
      const variant = node.variants.find(({ value }) => value === selected)
      // Choosing a variant replaces the whole value of the union, so fields
      // of the previous variant do not linger in the state.
      const choose: Form = {
        ...form,
        setValue: (_path, next) =>
          form.setValue(
            path,
            formValues(node, { [node.discriminator.key]: next })
          ),
      }

      return (
        <fieldset>
          {node.label ? <legend>{node.label}</legend> : null}
          <Field
            node={node.discriminator}
            path={discriminatorPath}
            form={choose}
          />
          <Fields fields={variant?.fields ?? []} path={path} form={form} />
        </fieldset>
      )
    }

    case 'array': {
      const rows = (value as unknown[] | undefined) ?? []
      const { element } = node

      return (
        <fieldset>
          <legend>{node.label}</legend>
          {rows.map((_row, index) => {
            const rowPath = joinPath(path, index)

            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: a row has no identity besides its position, and every input is controlled
              <div key={index}>
                {element.kind === 'object' ? (
                  <Fields fields={element.fields} path={rowPath} form={form} />
                ) : (
                  <Field node={element} path={rowPath} form={form} />
                )}
                <button
                  type='button'
                  onClick={() =>
                    form.setValue(
                      path,
                      rows.filter((_other, other) => other !== index)
                    )
                  }
                >
                  Remove
                </button>
              </div>
            )
          })}
          <button
            type='button'
            onClick={() => form.setValue(path, [...rows, formValues(element)])}
          >
            Add
          </button>
          {alert}
        </fieldset>
      )
    }

    case 'boolean':
      return (
        <div>
          <input
            id={id}
            name={path}
            type='checkbox'
            checked={value === true}
            onChange={event => form.setValue(path, event.target.checked)}
          />
          <label htmlFor={id}>{node.label}</label>
          {alert}
        </div>
      )

    case 'enum': {
      // Option values can be numbers or booleans, while a <select> only
      // knows text, so options are matched by the text of their value.

      return (
        <div>
          <label htmlFor={id}>{node.label}</label>
          <select
            id={id}
            name={path}
            value={String(value ?? '')}
            aria-invalid={error ? true : undefined}
            onChange={event =>
              form.setValue(
                path,
                node.options.find(
                  option => String(option.value) === event.target.value
                )?.value
              )
            }
          >
            {node.required ? null : <option value=''>—</option>}
            {node.options.map(option => (
              <option key={String(option.value)} value={String(option.value)}>
                {option.label}
              </option>
            ))}
          </select>
          {alert}
        </div>
      )
    }

    case 'file':
      // A file input cannot be given a value, so it only reports changes.
      return (
        <div>
          <label htmlFor={id}>{node.label}</label>
          <input
            id={id}
            name={path}
            type='file'
            accept={node.accept?.join(',')}
            aria-invalid={error ? true : undefined}
            onChange={event => form.setValue(path, event.target.files?.[0])}
          />
          {alert}
        </div>
      )

    default:
      return (
        <div>
          <label htmlFor={id}>{node.label}</label>
          <input
            id={id}
            name={path}
            type={inputType(node)}
            value={String(value ?? '')}
            placeholder={node.meta.placeholder}
            aria-required={node.required}
            aria-invalid={error ? true : undefined}
            onChange={event => form.setValue(path, event.target.value)}
          />
          {alert}
        </div>
      )
  }
}

type SchemaFormProps = {
  /** A `z.object()` or `z.discriminatedUnion()` schema. */
  schema: ZodType
  /** Called with the parsed output of the schema when the form is valid. */
  onSubmit: (values: unknown) => void
}

function SchemaForm({ schema, onSubmit }: SchemaFormProps): ReactNode {
  const root = useMemo(() => describeSchema(schema), [schema])
  const [state, setState] = useState<unknown>(() => formValues(schema))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const form: Form = {
    state,
    errors,
    setValue: (path, value) =>
      setState((current: unknown) => setAt(current, path, value)),
  }

  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault()

    const result = parseFormValues(schema, state)

    setErrors(result.success ? {} : result.errors)

    if (result.success) onSubmit(result.data)
  }

  return (
    <form noValidate onSubmit={submit}>
      <Field node={root} path='' form={form} />
      <button type='submit'>Submit</button>
    </form>
  )
}

export type { SchemaFormProps }
export { SchemaForm }
