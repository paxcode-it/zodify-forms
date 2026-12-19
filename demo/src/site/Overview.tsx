import { Bot, Component, GitFork, Layers, Server, Zap } from 'lucide-react'
import type { ReactNode } from 'react'

import { DemoPanels } from '@/App'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Code, Command } from './Code'
import { INSTALL_COMMAND, REGISTRY_COMMAND } from './links'

const SAMPLE = `import { z } from 'zod'
import { Form } from 'zodify-forms'

const schema = z.object({
  email: z.email().meta({ label: 'E-mail' }),
  age: z.number().min(18).optional(),
  role: z.enum(['admin', 'user']).default('user'),
})

export function SignUp() {
  // values: { email: string; age?: number; role: 'admin' | 'user' }
  return <Form schema={schema} onSubmit={values => save(values)} />
}`

const SHADCN_SAMPLE = `import { forms } from '@/components/forms'

<forms.Form schema={schema} onSubmit={save} />`

const FEATURES = [
  {
    icon: Layers,
    title: 'One source',
    text: 'Labels, options, limits, defaults and conditional fields are read from the schema. There is no second description of the form to keep in step.',
  },
  {
    icon: Component,
    title: 'Your components',
    text: 'Bind shadcn/ui or your own design system once. Every form of the app is rendered with it, and you can still place single fields by hand.',
  },
  {
    icon: Zap,
    title: 'Typing renders nothing',
    text: 'Text inputs are not controlled. A field renders when its message appears or goes away. The counters below show it.',
  },
  {
    icon: GitFork,
    title: 'Conditional fields',
    text: 'A discriminated union shows the fields of the chosen variant and validates only those. No show and hide logic to write.',
  },
  {
    icon: Server,
    title: 'Works with a server',
    text: 'Server-rendered HTML has the values. The same schema reads FormData in an action, and the messages it returns land next to their fields.',
  },
  {
    icon: Bot,
    title: 'Made for coding agents',
    text: 'An llms.txt with the whole API, errors that name the field and the fix, and one documented way to do each thing.',
  },
]

function Section(props: {
  title: string
  lead: string
  children: ReactNode
}): ReactNode {
  return (
    <section className='flex flex-col gap-6 *:min-w-0'>
      <div className='flex max-w-2xl flex-col gap-2'>
        <h2 className='text-2xl font-semibold tracking-tight'>{props.title}</h2>
        <p className='text-muted-foreground'>{props.lead}</p>
      </div>
      {props.children}
    </section>
  )
}

export function Overview(): ReactNode {
  return (
    <main className='mx-auto flex max-w-[1400px] flex-col gap-20 px-4 py-12 *:min-w-0 sm:px-8 sm:py-16'>
      <section className='grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-2'>
        <div className='flex flex-col items-start gap-6'>
          <Badge variant='outline'>React 19 · Zod 4 · React Hook Form</Badge>
          <h1 className='text-4xl font-semibold tracking-tight text-balance sm:text-5xl'>
            Forms from your Zod schemas
          </h1>
          <p className='max-w-xl text-lg text-muted-foreground'>
            zodify-forms renders a React form from a Zod schema: the right
            control for every field, validation and messages from the same
            schema, typed values on submit. With your components, or plain HTML.
          </p>
          <div className='w-full max-w-xl'>
            <Command command={INSTALL_COMMAND} />
          </div>
          <div className='flex flex-wrap gap-3'>
            <Button asChild size='lg'>
              <a href='#/playground'>Open the playground</a>
            </Button>
            <Button asChild size='lg' variant='outline'>
              <a href='#/docs/zodify-forms'>Read the docs</a>
            </Button>
          </div>
        </div>
        <Code code={SAMPLE} language='tsx' />
      </section>

      <section
        aria-label='What you get'
        className='grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3'
      >
        {FEATURES.map(feature => (
          <div key={feature.title} className='flex flex-col gap-2'>
            <feature.icon
              aria-hidden
              className='size-5 text-muted-foreground'
            />
            <h3 className='font-medium'>{feature.title}</h3>
            <p className='text-sm leading-relaxed text-muted-foreground'>
              {feature.text}
            </p>
          </div>
        ))}
      </section>

      <Section
        title='Count the renders'
        lead='A real form made from the schema on the left. Every field counts how often it renders and flashes when it does. Type, tab around, switch the account type, submit.'
      >
        <div className='overflow-x-auto pb-2'>
          <div className='min-w-[1100px]'>
            <DemoPanels />
          </div>
        </div>
      </Section>

      <Section
        title='With shadcn/ui'
        lead='One command adds the bindings and the components they use. Then any schema renders with your Field, Input, Select, RadioGroup, Checkbox, Switch and Button.'
      >
        <div className='grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2'>
          <Command command={REGISTRY_COMMAND} />
          <Code code={SHADCN_SAMPLE} language='tsx' />
        </div>
      </Section>

      <Section
        title='Two packages'
        lead='Use the React layer, or only the core with any framework or with none.'
      >
        <div className='grid gap-4 md:grid-cols-2'>
          <a
            href='#/docs/zodify-forms'
            className='flex flex-col gap-2 rounded-xl border p-5 transition-colors hover:bg-muted/50'
          >
            <span className='font-mono text-sm font-medium'>zodify-forms</span>
            <span className='text-sm leading-relaxed text-muted-foreground'>
              The React layer: generated forms, typed slots to lay a form out
              yourself, your own components, messages from the server,
              translation.
            </span>
          </a>
          <a
            href='#/docs/zod-to-fields'
            className='flex flex-col gap-2 rounded-xl border p-5 transition-colors hover:bg-muted/50'
          >
            <span className='font-mono text-sm font-medium'>zod-to-fields</span>
            <span className='text-sm leading-relaxed text-muted-foreground'>
              The core, about 5 kB and free of dependencies: a schema as a tree
              of field nodes, the state of its form, and parsing of what was
              submitted, FormData included.
            </span>
          </a>
        </div>
      </Section>
    </main>
  )
}
