import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { renderForm } from '../examples/html'

describe('examples/html', () => {
  it('renders inputs, selects and nested groups', () => {
    const schema = z.object({
      email: z.email().meta({ label: 'E-mail' }),
      age: z.number().optional(),
      role: z.enum(['admin', 'user']),
      address: z.object({ city: z.string() }),
    })

    expect(renderForm(schema)).toBe(
      [
        '<form>',
        '<label>E-mail <input name="email" type="email" required></label>',
        '<label>Age <input name="age" type="number"></label>',
        '<label>Role <select name="role"><option value="admin">Admin</option><option value="user">User</option></select></label>',
        '<fieldset><legend>Address</legend><label>City <input name="address.city" type="text" required></label></fieldset>',
        '</form>',
      ].join('\n')
    )
  })

  it('renders one group per variant of a discriminated union', () => {
    const schema = z.discriminatedUnion('type', [
      z.object({ type: z.literal('personal') }),
      z.object({ type: z.literal('company'), taxId: z.string() }),
    ])

    expect(renderForm(schema)).toBe(
      [
        '<form>',
        '<label>Type <select name="type"><option value="personal">Personal</option><option value="company">Company</option></select></label>',
        '<div data-when="personal"></div>',
        '<div data-when="company"><label>Tax id <input name="taxId" type="text" required></label></div>',
        '</form>',
      ].join('\n')
    )
  })

  it('escapes labels', () => {
    const schema = z.object({ a: z.string().meta({ label: '<b>"A"</b>' }) })

    expect(renderForm(schema)).toContain(
      '<label>&lt;b&gt;&quot;A&quot;&lt;/b&gt; <input'
    )
  })

  it('is the example shown in the README', async () => {
    const source = await Bun.file(
      `${import.meta.dir}/../examples/html.ts`
    ).text()
    const readme = await Bun.file(`${import.meta.dir}/../README.md`).text()
    const start = source.indexOf('import type')
    const end = source.indexOf('export {')

    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    expect(readme).toContain(source.slice(start, end).trim())
  })
})
