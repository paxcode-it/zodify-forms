import type { ReactNode } from 'react'
import type {
  DateNode,
  FieldOption,
  NumberNode,
  StringNode,
} from 'zod-to-fields'

import type {
  ArrayLayoutProps,
  BooleanFieldProps,
  EnumFieldProps,
  FieldComponents,
  FieldProps,
  FileFieldProps,
  FormErrorLayoutProps,
  LayoutComponents,
  MultiselectFieldProps,
  ObjectLayoutProps,
  SubmitLayoutProps,
} from '@/types'

type TextNode = StringNode | NumberNode | DateNode

/**
 * Attributes for the `<input>` of a string, number or date field: its
 * `type`, and the limits from the schema (`min`, `max`, `step`, `minLength`,
 * `maxLength`).
 *
 * @example
 * <input id={id} {...inputAttributes(node)} {...field} />
 */
const inputAttributes = (
  node: TextNode
): {
  type: string
  min?: number
  max?: number
  step?: number | 'any'
  minLength?: number
  maxLength?: number
} => {
  if (node.kind === 'number') {
    return {
      type: 'number',
      step: node.int ? 1 : 'any',
      ...(node.min !== undefined && { min: node.min }),
      ...(node.max !== undefined && { max: node.max }),
    }
  }

  if (node.kind === 'date') {
    return { type: node.format === 'iso-datetime' ? 'datetime-local' : 'date' }
  }

  const types: Record<string, string> = {
    email: 'email',
    url: 'url',
    time: 'time',
  }

  return {
    type: types[node.format ?? ''] ?? 'text',
    ...(node.minLength !== undefined && { minLength: node.minLength }),
    ...(node.maxLength !== undefined && { maxLength: node.maxLength }),
  }
}

type HintProps = { id: string; description?: string; error?: string }

/** Ids of the description and the message, for `aria-describedby`. */
const describedBy = (props: HintProps): string | undefined =>
  [
    props.description ? `${props.id}-description` : '',
    props.error ? `${props.id}-error` : '',
  ]
    .filter(Boolean)
    .join(' ') || undefined

function Hints(props: HintProps): ReactNode {
  return (
    <>
      {props.description ? (
        <p id={`${props.id}-description`}>{props.description}</p>
      ) : null}
      {props.error ? (
        <p id={`${props.id}-error`} role='alert'>
          {props.error}
        </p>
      ) : null}
    </>
  )
}

function TextField(props: FieldProps<string, TextNode>): ReactNode {
  const { field, id, node } = props

  return (
    <div data-field={node.kind}>
      <label htmlFor={id}>{props.label}</label>
      <input
        id={id}
        {...inputAttributes(node)}
        {...field}
        placeholder={props.placeholder}
        aria-required={props.required}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy(props)}
      />
      <Hints id={id} description={props.description} error={props.error} />
    </div>
  )
}

function CheckboxField(props: BooleanFieldProps): ReactNode {
  const { field, id } = props

  return (
    <div data-field='boolean'>
      <input
        id={id}
        type='checkbox'
        name={field.name}
        ref={field.ref}
        checked={field.value}
        onChange={field.onChange}
        onBlur={field.onBlur}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy(props)}
      />
      <label htmlFor={id}>{props.label}</label>
      <Hints id={id} description={props.description} error={props.error} />
    </div>
  )
}

function SelectField(props: EnumFieldProps): ReactNode {
  const { field, id, node } = props

  return (
    <div data-field='enum'>
      <label htmlFor={id}>{props.label}</label>
      <select
        id={id}
        name={field.name}
        ref={field.ref}
        // A <select> only knows text; the form maps it back to the option.
        value={String(field.value ?? '')}
        onChange={field.onChange}
        onBlur={field.onBlur}
        aria-required={props.required}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy(props)}
      >
        {props.required ? null : <option value=''>{props.placeholder}</option>}
        {node.options.map(option => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
      <Hints id={id} description={props.description} error={props.error} />
    </div>
  )
}

function CheckboxGroupField(props: MultiselectFieldProps): ReactNode {
  const { field, id, node } = props
  const options: FieldOption[] =
    node.element.kind === 'enum' ? node.element.options : []

  const toggle = (value: FieldOption['value'], checked: boolean): void =>
    field.onChange(
      checked
        ? [...field.value, value]
        : field.value.filter(selected => selected !== value)
    )

  return (
    <fieldset data-field='multiselect' aria-describedby={describedBy(props)}>
      <legend>{props.label}</legend>
      {options.map((option, index) => {
        const optionId = `${id}-option-${index}`

        return (
          <div key={String(option.value)}>
            <input
              id={optionId}
              type='checkbox'
              name={field.name}
              // The first option takes focus when the group is invalid.
              ref={index === 0 ? field.ref : undefined}
              value={String(option.value)}
              checked={field.value.includes(option.value)}
              onChange={event => toggle(option.value, event.target.checked)}
              onBlur={field.onBlur}
            />
            <label htmlFor={optionId}>{option.label}</label>
          </div>
        )
      })}
      <Hints id={id} description={props.description} error={props.error} />
    </fieldset>
  )
}

function FileField(props: FileFieldProps): ReactNode {
  const { field, id, node } = props

  return (
    <div data-field='file'>
      <label htmlFor={id}>{props.label}</label>
      <input
        id={id}
        type='file'
        name={field.name}
        ref={field.ref}
        accept={node.accept?.join(',')}
        onChange={field.onChange}
        onBlur={field.onBlur}
        required={props.required}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy(props)}
      />
      <Hints id={id} description={props.description} error={props.error} />
    </div>
  )
}

function Fieldset(props: ObjectLayoutProps): ReactNode {
  return (
    <fieldset data-field={props.node.kind}>
      <legend>{props.label}</legend>
      {props.description ? <p>{props.description}</p> : null}
      {props.children}
      {props.error ? <p role='alert'>{props.error}</p> : null}
    </fieldset>
  )
}

function ArrayFieldset(props: ArrayLayoutProps): ReactNode {
  // A row of several fields is a group with a name, so "Remove" says which
  // row it removes. A single value is named by its own label already.
  const { kind } = props.node.element
  const named = kind === 'object' || kind === 'union'

  return (
    <fieldset data-field='array'>
      <legend>{props.label}</legend>
      {props.description ? <p>{props.description}</p> : null}
      {props.rows.map(row => {
        const content = (
          <>
            {row.children}
            {row.error ? <p role='alert'>{row.error}</p> : null}
            <button type='button' onClick={row.remove}>
              Remove
            </button>
          </>
        )

        return named ? (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset needs a visible legend, and the row has none
          <div
            key={row.key}
            data-row={row.index}
            role='group'
            aria-label={`${props.label} ${row.index + 1}`}
          >
            {content}
          </div>
        ) : (
          <div key={row.key} data-row={row.index}>
            {content}
          </div>
        )
      })}
      <button type='button' onClick={props.append}>
        Add
      </button>
      {props.error ? <p role='alert'>{props.error}</p> : null}
    </fieldset>
  )
}

function SubmitButton(props: SubmitLayoutProps): ReactNode {
  return (
    <button type='submit' disabled={props.submitting}>
      {props.children}
    </button>
  )
}

function FormError(props: FormErrorLayoutProps): ReactNode {
  return <p role='alert'>{props.message}</p>
}

/** Plain, unstyled HTML field components. The default for every kind. */
const htmlComponents: FieldComponents = {
  string: TextField,
  number: TextField,
  date: TextField,
  boolean: CheckboxField,
  enum: SelectField,
  multiselect: CheckboxGroupField,
  file: FileField,
}

/** Plain, unstyled HTML layout components. The default for every part. */
const htmlLayout: LayoutComponents = {
  object: Fieldset,
  array: ArrayFieldset,
  submit: SubmitButton,
  formError: FormError,
}

export { htmlComponents, htmlLayout, inputAttributes }
