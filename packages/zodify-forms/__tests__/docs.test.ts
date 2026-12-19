import { describe, expect, it } from 'bun:test'
import * as entry from '@/index'

const read = (file: string): Promise<string> =>
  Bun.file(`${import.meta.dir}/../${file}`).text()

describe('documentation shipped with the package', () => {
  it('exports what the documentation describes', () => {
    expect(Object.keys(entry).sort()).toEqual([
      'Form',
      'createZodifyForms',
      'htmlComponents',
      'htmlLayout',
      'inputAttributes',
      'useForm',
    ])
  })

  it.each(['README.md', 'llms.txt'])('names every export in %s', async file => {
    const text = await read(file)

    for (const name of Object.keys(entry)) {
      expect(text).toContain(name)
    }
  })

  it('publishes llms.txt', async () => {
    const manifest = JSON.parse(await read('package.json')) as {
      files: string[]
    }

    expect(manifest.files).toContain('llms.txt')
  })
})
