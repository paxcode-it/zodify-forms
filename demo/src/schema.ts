import { z } from 'zod'

const account = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('personal').meta({ component: 'radio' }),
  }),
  z.object({
    type: z.literal('company'),
    company: z.string(),
    taxId: z.string().meta({ label: 'Tax ID' }),
  }),
])

export const schema = z.object({
  name: z.string().min(2, 'At least 2 characters'),
  email: z.email().meta({ label: 'E-mail' }),
  role: z.enum(['developer', 'designer', 'manager']),
  account,
  newsletter: z.boolean().default(true).meta({
    label: 'Product news',
    description: 'One e-mail a month.',
    component: 'switch',
  }),
})
