import type { EnumNode, FieldNode, UnionNode } from 'zod-to-fields'

/** `joinPath('tags', 0)` is `'tags.0'`; the root path is `''`. */
const joinPath = (parent: string, key: string | number): string =>
  parent ? `${parent}.${key}` : String(key)

/** The option of an enum that `value` stands for, as a value or as text. */
const matchOption = (node: EnumNode, value: unknown): unknown => {
  if (value === '' || value === undefined || value === null) return undefined

  const option = node.options.find(
    option => option.value === value || String(option.value) === value
  )

  return option ? option.value : value
}

/** A step through a union on the way to a field. */
type Guard = {
  /** Path of the discriminator that decides whether the field exists. */
  path: string
  union: UnionNode
  /** Key of the field inside the variants. */
  key: string
}

type Located = {
  node: FieldNode
  /** Set when the field is the discriminator of this union. */
  discriminatorOf?: { union: UnionNode; path: string }
}

/**
 * Finds the node for a dot path such as `account.taxId` or `tags.0.name`.
 *
 * A path through a union depends on the selected variant. `selected` gives
 * the current value of a discriminator by its path; without it, the first
 * variant that has the field is used, which is enough to learn which
 * discriminators the path depends on (`guards`).
 */
const locate = (
  root: FieldNode,
  name: string,
  selected?: (discriminatorPath: string) => unknown
): { found?: Located; guards: Guard[] } => {
  const guards: Guard[] = []
  let node = root
  let path = ''
  let discriminatorOf: Located['discriminatorOf']

  for (const segment of name.split('.')) {
    discriminatorOf = undefined

    if (node.kind === 'object') {
      const field = node.fields.find(({ key }) => key === segment)

      if (!field) return { guards }

      node = field
    } else if (node.kind === 'array') {
      if (!/^\d+$/.test(segment)) return { guards }

      node = node.element
    } else if (node.kind === 'union') {
      const union = node
      const discriminatorPath = joinPath(path, union.discriminator.key)

      if (segment === union.discriminator.key) {
        discriminatorOf = { union, path }
        node = union.discriminator
      } else {
        guards.push({ path: discriminatorPath, union, key: segment })

        const variants = selected
          ? union.variants.filter(
              ({ value }) =>
                value ===
                matchOption(union.discriminator, selected(discriminatorPath))
            )
          : union.variants
        const field = variants
          .flatMap(({ fields }) => fields)
          .find(({ key }) => key === segment)

        if (!field) return { guards }

        node = field
      }
    } else {
      return { guards }
    }

    path = joinPath(path, segment)
  }

  return {
    found: discriminatorOf ? { node, discriminatorOf } : { node },
    guards,
  }
}

/** Names of the fields that can follow the root, for error messages. */
const topLevelKeys = (root: FieldNode): string[] => {
  if (root.kind === 'object') return root.fields.map(({ key }) => key)
  if (root.kind !== 'union') return []

  return [
    ...new Set([
      root.discriminator.key,
      ...root.variants.flatMap(({ fields }) => fields.map(({ key }) => key)),
    ]),
  ]
}

export type { Guard, Located }
export { joinPath, locate, matchOption, topLevelKeys }
