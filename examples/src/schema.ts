import { z } from 'zod'

/** The schema every example renders. */
const signupSchema = z.object({
  email: z.email().meta({ label: 'E-mail', placeholder: 'you@example.com' }),
  age: z.number().int().min(18).optional(),
  newsletter: z.boolean().default(true),
  account: z.discriminatedUnion('type', [
    z.object({ type: z.literal('personal') }),
    z.object({
      type: z.literal('company'),
      taxId: z.string().min(1).meta({ label: 'Tax ID' }),
    }),
  ]),
  tags: z.array(z.object({ name: z.string().min(1) })).max(3),
})

export { signupSchema }
