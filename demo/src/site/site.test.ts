import { describe, expect, it } from 'bun:test'
import { describeSchema, formValues } from 'zod-to-fields'

import { decodeCode, encodeCode, evaluate } from './evaluate'
import { renderMarkdown, resolveLink, slug, withoutBanner } from './markdown'
import { PRESETS } from './presets'
import { parseRoute } from './route'

describe('routes', () => {
  it('reads the page from the hash', () => {
    expect(parseRoute('')).toEqual({ page: 'overview' })
    expect(parseRoute('#/')).toEqual({ page: 'overview' })
    expect(parseRoute('#/playground')).toEqual({ page: 'playground' })
    expect(parseRoute('#/playground?code=abc')).toEqual({
      page: 'playground',
      code: 'abc',
    })
    expect(parseRoute('#/docs/zod-to-fields')).toEqual({
      page: 'docs',
      name: 'zod-to-fields',
    })
    expect(parseRoute('#/docs/zodify-forms/arrays')).toEqual({
      page: 'docs',
      name: 'zodify-forms',
      section: 'arrays',
    })
  })

  it('opens the first package for docs it does not know', () => {
    expect(parseRoute('#/docs/nope')).toEqual({
      page: 'docs',
      name: 'zodify-forms',
    })
  })
})

describe('markdown of a README', () => {
  it('turns its links into pages of the site or files on GitHub', () => {
    expect(resolveLink('#renders', 'zodify-forms')).toBe(
      '#/docs/zodify-forms/renders'
    )
    expect(resolveLink('../zod-to-fields', 'zodify-forms')).toBe(
      '#/docs/zod-to-fields'
    )
    expect(
      resolveLink(
        'https://github.com/paxcode-it/zodify-forms/blob/main/packages/zod-to-fields/README.md',
        'zodify-forms'
      )
    ).toBe('#/docs/zod-to-fields')
    expect(resolveLink('LICENSE', 'zod-to-fields')).toBe(
      'https://github.com/paxcode-it/zodify-forms/blob/main/packages/zod-to-fields/LICENSE'
    )
    expect(resolveLink('https://zod.dev', 'zod-to-fields')).toBe(
      'https://zod.dev'
    )
  })

  it('gives headings ids and lists the sections', () => {
    const { html, headings } = renderMarkdown(
      '# Title\n\n## Laying a form out yourself\n\nSee [Renders](#renders).\n\n### Deeper\n',
      'zodify-forms'
    )

    expect(slug('Laying a form out yourself')).toBe(
      'laying-a-form-out-yourself'
    )
    expect(headings).toEqual([
      { id: 'laying-a-form-out-yourself', text: 'Laying a form out yourself' },
    ])
    expect(html).toContain('<h2 id="laying-a-form-out-yourself">')
    expect(html).toContain('<a href="#/docs/zodify-forms/renders">Renders</a>')
  })

  it('replaces the banner of a README with the name of the package', () => {
    const readme =
      '<h1 align="center">\n  Zod To Fields\n</h1>\n<p align="center">\n  <img src="logo.svg" />\n</p>\n\n<p align="center">\n  <a href="x"><img src="badge.svg" /></a>\n</p>\n\n`zod-to-fields` turns\n\n<p>kept</p>\n'

    expect(withoutBanner(readme, 'zod-to-fields')).toBe(
      '# zod-to-fields\n\n`zod-to-fields` turns\n\n<p>kept</p>\n'
    )
    expect(withoutBanner('Plain start\n', 'zodify-forms')).toBe(
      '# zodify-forms\n\nPlain start\n'
    )
  })

  it('highlights code and escapes what it does not know', () => {
    const { html } = renderMarkdown(
      '```ts\nconst a = 1\n```\n\n```\n<b>\n```\n',
      'zodify-forms'
    )

    expect(html).toContain('hljs-keyword')
    expect(html).toContain('&lt;b&gt;')
  })
})

describe('the code of the playground', () => {
  it('returns the schema it defines', () => {
    const result = evaluate('const schema = z.object({ a: z.string() })')

    expect(result.schema && formValues(result.schema)).toEqual({ a: '' })
  })

  it('says what is wrong otherwise', () => {
    expect(evaluate('const other = 1').error).toContain('named `schema`')
    expect(evaluate('const schema = z.object({').error).toBeTruthy()
    expect(evaluate('const schema = nope()').error).toContain('nope')
  })

  it('survives a trip through an address', () => {
    const code = 'const schema = z.object({ imię: z.string() }) // ✓'

    expect(decodeCode(encodeCode(code))).toBe(code)
    expect(encodeCode(code)).toMatch(/^[\w-]+$/)
    expect(decodeCode('%%%')).toBeUndefined()
  })

  it.each(PRESETS)('preset "$title" is a schema that can be a form', preset => {
    const { schema, error } = evaluate(preset.code)

    expect(error).toBeUndefined()
    expect(schema && describeSchema(schema).kind).toMatch(/object|union/)
    expect(schema && formValues(schema)).toBeObject()
  })
})
