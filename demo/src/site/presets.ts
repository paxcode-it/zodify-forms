/** Schemas to start the playground from. Plain JavaScript: `z` is given. */
export type Preset = { name: string; title: string; code: string }

export const PRESETS: Preset[] = [
  {
    name: 'sign-up',
    title: 'Sign up',
    code: `const schema = z.object({
  name: z.string().min(2, 'At least 2 characters'),
  email: z.email().meta({
    label: 'E-mail',
    placeholder: 'you@example.com',
    description: 'We only use it to sign you in.',
  }),
  age: z.number().int().min(18, 'Adults only').optional(),
  role: z.enum(['dev', 'pm', 'design']).meta({
    optionLabels: {
      dev: 'Developer',
      pm: 'Product manager',
      design: 'Designer',
    },
  }),
  bio: z.string().max(200).optional().meta({ component: 'textarea' }),
  terms: z.literal(true, 'You have to accept the terms').meta({
    label: 'I accept the terms',
  }),
})`,
  },
  {
    name: 'conditional',
    title: 'Conditional fields',
    code: `// Fields of every variant, plus the fields of the chosen one.
const schema = z
  .object({ email: z.email().meta({ label: 'E-mail' }) })
  .and(
    z.discriminatedUnion('type', [
      z.object({
        type: z.literal('person').meta({
          label: 'Account',
          component: 'radio',
          optionLabels: { person: 'Private person', company: 'Company' },
        }),
        firstName: z.string(),
        lastName: z.string(),
      }),
      z.object({
        type: z.literal('company'),
        company: z.string(),
        taxId: z.string().meta({ label: 'Tax ID' }),
        // A yes/no union is a checkbox that reveals more fields.
        invoice: z.discriminatedUnion('byEmail', [
          z.object({ byEmail: z.literal(false) }),
          z.object({ byEmail: z.literal(true), sendTo: z.email() }),
        ]),
      }),
    ])
  )`,
  },
  {
    name: 'rows',
    title: 'Rows and lists',
    code: `const schema = z.object({
  team: z.string(),
  members: z
    .array(
      z.object({
        name: z.string(),
        role: z.enum(['dev', 'pm', 'design']),
      })
    )
    .min(1, 'Add at least one member')
    .max(4),
  // A list of plain values, and a list of choices.
  links: z.array(z.url()),
  skills: z.array(z.enum(['react', 'node', 'sql', 'css'])),
})`,
  },
  {
    name: 'dates',
    title: 'Dates and numbers',
    code: `const schema = z
  .object({
    from: z.iso.date().meta({ label: 'Check-in' }),
    to: z.iso.date().meta({ label: 'Check-out' }),
    arrival: z.iso.datetime().optional().meta({ label: 'Arrival time' }),
    guests: z.number().int().min(1).max(6).default(2),
    budget: z.number().min(0).optional().meta({ description: 'Per night.' }),
  })
  // A message for the form as a whole.
  .refine(stay => stay.from <= stay.to, 'Check-out is before check-in')`,
  },
  {
    name: 'files',
    title: 'Files',
    code: `const schema = z.object({
  title: z.string(),
  cover: z
    .file()
    .mime(['image/png', 'image/jpeg'], 'A PNG or a JPEG')
    .max(2_000_000, 'At most 2 MB'),
  attachment: z.file().optional(),
})`,
  },
  {
    name: 'async',
    title: 'A check on the server',
    code: `// "taken@example.com" is taken. The check waits like a request would.
const isTaken = email =>
  new Promise(done => setTimeout(() => done(email === 'taken@example.com'), 600))

const schema = z.object({
  email: z.email().refine(async email => !(await isTaken(email)), {
    error: 'Already registered',
  }),
  password: z.string().min(8, 'At least 8 characters'),
})`,
  },
]
