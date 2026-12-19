import { describe, expect, it } from 'bun:test'
import * as entry from '@/index'

const read = (file: string): Promise<string> =>
  Bun.file(`${import.meta.dir}/../${file}`).text()

describe('documentation shipped with the package', () => {
  it('names every export in llms.txt', async () => {
    const llms = await read('llms.txt')

    for (const name of Object.keys(entry)) {
      expect(llms).toContain(`${name}(`)
    }
  })

  it('names every export in the README', async () => {
    const readme = await read('README.md')

    for (const name of Object.keys(entry)) {
      expect(readme).toContain(`${name}(`)
    }
  })

  it('publishes llms.txt', async () => {
    const manifest = JSON.parse(await read('package.json')) as {
      files: string[]
    }

    expect(manifest.files).toContain('llms.txt')
  })
})
