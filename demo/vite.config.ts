import { readFile } from 'node:fs/promises'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const SITE_URL = 'https://paxcode-it.github.io/zodify-forms'
const PACKAGES = ['zodify-forms', 'zod-to-fields']

const packageFile = (name: string, file: string): Promise<string> =>
  readFile(path.resolve(import.meta.dirname, '../packages', name, file), 'utf8')

/**
 * Publishes the files that coding agents read: `llms.txt` (where to look),
 * `llms-full.txt` (everything in one file) and the `llms.txt` of each
 * package under its name.
 */
const llmsFiles = (): Plugin => ({
  name: 'llms-files',
  async generateBundle() {
    const guides = await Promise.all(
      PACKAGES.map(name => packageFile(name, 'llms.txt'))
    )
    const readmes = await Promise.all(
      PACKAGES.map(name => packageFile(name, 'README.md'))
    )
    const index = [
      '# zodify-forms',
      '',
      '> React forms generated from Zod 4 schemas, and the framework-free core they are built on.',
      '',
      '## Packages',
      '',
      `- [zodify-forms](${SITE_URL}/zodify-forms/llms.txt): the React layer. \`Form\`, \`useForm\`, your own components, messages from the server.`,
      `- [zod-to-fields](${SITE_URL}/zod-to-fields/llms.txt): the core. A schema as field nodes, form state, parsing of FormData.`,
      '',
      '## More',
      '',
      `- [Everything in one file](${SITE_URL}/llms-full.txt): both guides and both READMEs.`,
      `- [Playground](${SITE_URL}/#/playground): edit a schema, see the form.`,
      `- [shadcn/ui bindings](${SITE_URL}/r/zodify-forms.json): \`npx shadcn@latest add ${SITE_URL}/r/zodify-forms.json\``,
      '',
    ].join('\n')

    this.emitFile({ type: 'asset', fileName: 'llms.txt', source: index })
    this.emitFile({
      type: 'asset',
      fileName: 'llms-full.txt',
      source: [...guides, ...readmes].join('\n\n---\n\n'),
    })

    for (const [at, name] of PACKAGES.entries()) {
      this.emitFile({
        type: 'asset',
        fileName: `${name}/llms.txt`,
        source: guides[at] ?? '',
      })
    }
  },
})

export default defineConfig({
  // GitHub Pages serves the site from /zodify-forms/.
  base: process.env.SITE_BASE ?? '/',
  plugins: [react(), tailwindcss(), llmsFiles()],
  // The editor of the playground is one large chunk, loaded with its page.
  build: { chunkSizeWarningLimit: 900 },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
})
