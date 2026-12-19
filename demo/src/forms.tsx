/**
 * zodify-forms bound to shadcn/ui. Copy this file into an app that has the
 * shadcn components it imports, and render any Zod schema with `Form` or
 * `useForm`.
 */
import type { ReactNode } from 'react'
import {
  type ArrayLayoutProps,
  type BooleanFieldProps,
  createZodifyForms,
  type DateFieldProps,
  type EnumFieldProps,
  type FileFieldProps,
  type FormErrorLayoutProps,
  inputAttributes,
  type LayoutComponents,
  type MultiselectFieldProps,
  type NumberFieldProps,
  type ObjectLayoutProps,
  type StringFieldProps,
  type SubmitLayoutProps,
} from 'zodify-forms'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

const invalid = (error: string | undefined): true | undefined =>
  error ? true : undefined

function TextField(
  props: StringFieldProps | NumberFieldProps | DateFieldProps
): ReactNode {
  const { field, id, error, node } = props

  return (
    <Field data-invalid={invalid(error)}>
      <FieldLabel htmlFor={id}>{props.label}</FieldLabel>
      <Input
        id={id}
        {...inputAttributes(node)}
        {...field}
        placeholder={props.placeholder}
        aria-invalid={invalid(error)}
      />
      {props.description ? (
        <FieldDescription>{props.description}</FieldDescription>
      ) : null}
      <FieldError>{error}</FieldError>
    </Field>
  )
}

function TextareaField(props: StringFieldProps): ReactNode {
  const { field, id, error } = props

  return (
    <Field data-invalid={invalid(error)}>
      <FieldLabel htmlFor={id}>{props.label}</FieldLabel>
      <Textarea
        id={id}
        {...field}
        placeholder={props.placeholder}
        aria-invalid={invalid(error)}
      />
      {props.description ? (
        <FieldDescription>{props.description}</FieldDescription>
      ) : null}
      <FieldError>{error}</FieldError>
    </Field>
  )
}

function SelectField(props: EnumFieldProps): ReactNode {
  const { field, id, error, node } = props

  return (
    <Field data-invalid={invalid(error)}>
      <FieldLabel htmlFor={id}>{props.label}</FieldLabel>
      <Select
        name={field.name}
        // The select works with text; the form maps it back to the option.
        value={field.value === undefined ? '' : String(field.value)}
        onValueChange={field.onChange}
      >
        <SelectTrigger
          id={id}
          ref={field.ref}
          onBlur={field.onBlur}
          aria-invalid={invalid(error)}
          className='w-full'
        >
          <SelectValue placeholder={props.placeholder ?? 'Select'} />
        </SelectTrigger>
        <SelectContent>
          {node.options.map(option => (
            <SelectItem key={String(option.value)} value={String(option.value)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {props.description ? (
        <FieldDescription>{props.description}</FieldDescription>
      ) : null}
      <FieldError>{error}</FieldError>
    </Field>
  )
}

function RadioField(props: EnumFieldProps): ReactNode {
  const { field, id, error, node } = props

  return (
    <Field data-invalid={invalid(error)}>
      <FieldLabel id={`${id}-label`}>{props.label}</FieldLabel>
      <RadioGroup
        name={field.name}
        value={field.value === undefined ? '' : String(field.value)}
        onValueChange={field.onChange}
        onBlur={field.onBlur}
        aria-labelledby={`${id}-label`}
        className='flex gap-6'
      >
        {node.options.map((option, index) => (
          <Field key={String(option.value)} orientation='horizontal'>
            <RadioGroupItem
              id={`${id}-option-${index}`}
              ref={index === 0 ? field.ref : undefined}
              value={String(option.value)}
            />
            <FieldLabel
              htmlFor={`${id}-option-${index}`}
              className='font-normal'
            >
              {option.label}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
      <FieldError>{error}</FieldError>
    </Field>
  )
}

function CheckboxField(props: BooleanFieldProps): ReactNode {
  const { field, id, error } = props

  return (
    <Field orientation='horizontal' data-invalid={invalid(error)}>
      <Checkbox
        id={id}
        name={field.name}
        ref={field.ref}
        checked={field.value}
        onCheckedChange={checked => field.onChange(checked === true)}
        onBlur={field.onBlur}
        aria-invalid={invalid(error)}
      />
      <FieldContent>
        <FieldLabel htmlFor={id}>{props.label}</FieldLabel>
        {props.description ? (
          <FieldDescription>{props.description}</FieldDescription>
        ) : null}
        <FieldError>{error}</FieldError>
      </FieldContent>
    </Field>
  )
}

function SwitchField(props: BooleanFieldProps): ReactNode {
  const { field, id, error } = props

  return (
    <Field orientation='horizontal' data-invalid={invalid(error)}>
      <FieldContent>
        <FieldLabel htmlFor={id}>{props.label}</FieldLabel>
        {props.description ? (
          <FieldDescription>{props.description}</FieldDescription>
        ) : null}
        <FieldError>{error}</FieldError>
      </FieldContent>
      <Switch
        id={id}
        name={field.name}
        ref={field.ref}
        checked={field.value}
        onCheckedChange={field.onChange}
        onBlur={field.onBlur}
      />
    </Field>
  )
}

function CheckboxGroupField(props: MultiselectFieldProps): ReactNode {
  const { field, id, error, node } = props
  const options = node.element.kind === 'enum' ? node.element.options : []

  return (
    <FieldSet data-invalid={invalid(error)}>
      <FieldLegend variant='label'>{props.label}</FieldLegend>
      {props.description ? (
        <FieldDescription>{props.description}</FieldDescription>
      ) : null}
      <FieldGroup data-slot='checkbox-group'>
        {options.map((option, index) => (
          <Field key={String(option.value)} orientation='horizontal'>
            <Checkbox
              id={`${id}-option-${index}`}
              ref={index === 0 ? field.ref : undefined}
              checked={field.value.includes(option.value)}
              onCheckedChange={checked =>
                field.onChange(
                  checked === true
                    ? [...field.value, option.value]
                    : field.value.filter(value => value !== option.value)
                )
              }
              onBlur={field.onBlur}
            />
            <FieldLabel
              htmlFor={`${id}-option-${index}`}
              className='font-normal'
            >
              {option.label}
            </FieldLabel>
          </Field>
        ))}
      </FieldGroup>
      <FieldError>{error}</FieldError>
    </FieldSet>
  )
}

function FileField(props: FileFieldProps): ReactNode {
  const { field, id, error, node } = props

  return (
    <Field data-invalid={invalid(error)}>
      <FieldLabel htmlFor={id}>{props.label}</FieldLabel>
      <Input
        id={id}
        type='file'
        name={field.name}
        ref={field.ref}
        accept={node.accept?.join(',')}
        // A file input cannot be given a value; it only reports the choice.
        onChange={field.onChange}
        onBlur={field.onBlur}
        aria-invalid={invalid(error)}
      />
      {props.description ? (
        <FieldDescription>{props.description}</FieldDescription>
      ) : null}
      <FieldError>{error}</FieldError>
    </Field>
  )
}

function Group(props: ObjectLayoutProps): ReactNode {
  return (
    <FieldSet>
      <FieldLegend>{props.label}</FieldLegend>
      {props.description ? (
        <FieldDescription>{props.description}</FieldDescription>
      ) : null}
      <FieldGroup>{props.children}</FieldGroup>
      <FieldError>{props.error}</FieldError>
    </FieldSet>
  )
}

function Rows(props: ArrayLayoutProps): ReactNode {
  return (
    <FieldSet>
      <FieldLegend>{props.label}</FieldLegend>
      {props.description ? (
        <FieldDescription>{props.description}</FieldDescription>
      ) : null}
      {props.rows.map(row => (
        <div key={row.key} className='flex items-end gap-3'>
          <FieldGroup className='flex-1'>
            {row.children}
            <FieldError>{row.error}</FieldError>
          </FieldGroup>
          <Button
            type='button'
            variant='outline'
            aria-label={`Remove ${props.label} ${row.index + 1}`}
            onClick={row.remove}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        type='button'
        variant='outline'
        className='w-fit'
        onClick={props.append}
      >
        Add
      </Button>
      <FieldError>{props.error}</FieldError>
    </FieldSet>
  )
}

function Submit(props: SubmitLayoutProps): ReactNode {
  return (
    <Button type='submit' disabled={props.submitting} className='w-fit'>
      {props.children}
    </Button>
  )
}

function FormError(props: FormErrorLayoutProps): ReactNode {
  return <FieldError>{props.message}</FieldError>
}

/** Field components by kind, plus the extra ones a schema can ask for. */
export const components = {
  string: TextField,
  number: TextField,
  date: TextField,
  boolean: CheckboxField,
  enum: SelectField,
  multiselect: CheckboxGroupField,
  file: FileField,
  textarea: TextareaField,
  radio: RadioField,
  switch: SwitchField,
}

export const layout: LayoutComponents = {
  object: Group,
  array: Rows,
  submit: Submit,
  formError: FormError,
}

export const forms = createZodifyForms({ components, layout })
