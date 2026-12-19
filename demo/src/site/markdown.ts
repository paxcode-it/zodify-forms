import { Marked, type Tokens } from 'marked'

import { highlight } from './Code'
import { PACKAGES, type PackageName, REPO_URL } from './links'

export type Heading = { id: string; text: string }

/** `Laying a form out yourself` becomes `laying-a-form-out-yourself`. */
export const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

/**
 * Where a link of a README leads on this site. Sections and the other
 * package are pages here; every other relative path is a file on GitHub.
 */
export const resolveLink = (href: string, name: PackageName): string => {
  if (/^[a-z]+:/i.test(href)) {
    const page = PACKAGES.find(item =>
      href.startsWith(`${REPO_URL}/blob/main/packages/${item}/README.md`)
    )

    return page ? `#/docs/${page}` : href
  }

  if (href.startsWith('#')) return `#/docs/${name}/${href.slice(1)}`

  const other = PACKAGES.find(
    item => href === `../${item}` || href.startsWith(`../${item}/README`)
  )

  if (other) return `#/docs/${other}`

  return new URL(href, `${REPO_URL}/blob/main/packages/${name}/`).href
}

/** The address an image of a README is served from. */
const resolveImage = (src: string, name: PackageName): string =>
  /^[a-z]+:/i.test(src)
    ? src
    : new URL(
        src,
        `https://raw.githubusercontent.com/paxcode-it/zodify-forms/main/packages/${name}/`
      ).href

/**
 * A README without the centred title, logo and badges it opens with on
 * GitHub and npm. The site has its own header, and shows the name instead.
 */
export const withoutBanner = (source: string, name: PackageName): string =>
  `# ${name}\n\n${source.replace(/^(?:\s*<(h1|p)\b[^>]*>[\s\S]*?<\/\1>)+\s*/, '')}`

/** The HTML of a README, and its second-level headings for the menu. */
export const renderMarkdown = (
  source: string,
  name: PackageName
): { html: string; headings: Heading[] } => {
  const headings: Heading[] = []
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth }: Tokens.Heading): string {
        const text = this.parser.parseInline(tokens)
        const plain = tokens
          .map(token => ('text' in token ? token.text : ''))
          .join('')
        const id = slug(plain)

        if (depth === 2) headings.push({ id, text: plain })

        return `<h${depth} id="${id}">${text}</h${depth}>\n`
      },
      code({ text, lang }: Tokens.Code): string {
        return `<pre><code class="hljs">${highlight(text, lang)}</code></pre>\n`
      },
      link({ href, tokens }: Tokens.Link): string {
        return `<a href="${escapeHtml(resolveLink(href, name))}">${this.parser.parseInline(tokens)}</a>`
      },
      image({ href, text }: Tokens.Image): string {
        return `<img src="${escapeHtml(resolveImage(href, name))}" alt="${escapeHtml(text)}" loading="lazy">`
      },
      table(token: Tokens.Table): string {
        const row = (cells: Tokens.TableCell[], tag: string): string =>
          `<tr>${cells.map(cell => `<${tag}>${this.parser.parseInline(cell.tokens)}</${tag}>`).join('')}</tr>`

        return `<div class="table-scroll"><table><thead>${row(token.header, 'th')}</thead><tbody>${token.rows.map(cells => row(cells, 'td')).join('')}</tbody></table></div>\n`
      },
    },
  })

  return {
    html: marked.parse(withoutBanner(source, name), { async: false }),
    headings,
  }
}
