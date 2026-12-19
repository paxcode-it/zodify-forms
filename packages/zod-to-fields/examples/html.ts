/**
 * Renders a Zod schema as a plain HTML form, without any framework.
 * It shows how to handle every kind of field node.
 */
import type { ZodType } from 'zod'
import { describeSchema, type FieldNode } from 'zod-to-fields'

const escapeHtml = (value: unknown): string =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const input = (node: FieldNode, type: string): string => {
  const required = node.required ? ' required' : ''

  return `<label>${escapeHtml(node.label)} <input name="${escapeHtml(node.path)}" type="${type}"${required}></label>`
}

/** Fields of an object are siblings; a variant only applies for one value. */
const renderGroup = (node: FieldNode, separator: string): string => {
  if (node.kind === 'object') {
    return node.fields.map(renderField).join(separator)
  }

  if (node.kind === 'union') {
    const variants = node.variants.map(
      variant =>
        `<div data-when="${escapeHtml(variant.value)}">${variant.fields.map(renderField).join('')}</div>`
    )

    return [renderField(node.discriminator), ...variants].join(separator)
  }

  return renderField(node)
}

const renderField = (node: FieldNode): string => {
  switch (node.kind) {
    case 'string':
      return input(node, node.format === 'email' ? 'email' : 'text')
    case 'number':
      return input(node, 'number')
    case 'date':
      return input(
        node,
        node.format === 'iso-datetime' ? 'datetime-local' : 'date'
      )
    case 'file':
      return input(node, 'file')
    case 'boolean':
      return `<label><input name="${escapeHtml(node.path)}" type="checkbox"> ${escapeHtml(node.label)}</label>`
    case 'enum': {
      const options = node.options.map(
        option =>
          `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`
      )

      return `<label>${escapeHtml(node.label)} <select name="${escapeHtml(node.path)}">${options.join('')}</select></label>`
    }
    case 'array':
      // One row. A real form repeats it and replaces `*` with the row index.
      return `<fieldset><legend>${escapeHtml(node.label)}</legend>${renderGroup(node.element, '')}</fieldset>`
    case 'object':
    case 'union':
      return `<fieldset><legend>${escapeHtml(node.label)}</legend>${renderGroup(node, '')}</fieldset>`
  }
}

const renderForm = (schema: ZodType): string =>
  ['<form>', renderGroup(describeSchema(schema), '\n'), '</form>'].join('\n')

export { renderForm }
