import { memo, type ReactNode, useEffect, useState } from 'react'
import type { z } from 'zod'

import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { watchEvents } from '@/inspector/events'
import { Inspector } from '@/inspector/Inspector'
import { RenderFrame } from '@/inspector/RenderFrame'
import { useForm } from '@/inspector/tracked'
import { schema } from '@/schema'
import source from '@/schema.ts?raw'

type Account = z.output<typeof schema>

const TOKENS = /('[^']*')|\b(export|const)\b|\b(z)\./g

/** The schema file as shown on the page, with a little colour. */
function Source(): ReactNode {
  const code = source.slice(source.indexOf('const')).trimEnd()
  const parts: ReactNode[] = []
  let last = 0

  for (const match of code.matchAll(TOKENS)) {
    const [text, string, keyword] = match
    const className = string
      ? 'text-emerald-700'
      : keyword
        ? 'text-violet-700'
        : 'text-sky-700'
    const token = string ?? keyword ?? 'z'

    parts.push(code.slice(last, match.index))
    parts.push(
      <span key={match.index} className={className}>
        {token}
      </span>
    )
    last = match.index + token.length
    // The dot after `z` stays plain.
    if (text.length > token.length) last = match.index + token.length
  }

  parts.push(code.slice(last))

  return (
    <pre className='overflow-x-auto font-mono text-[11.5px] leading-[1.65]'>
      <code>{parts}</code>
    </pre>
  )
}

const DemoForm = memo(function DemoForm(props: {
  onSubmit: (values: Account) => void
}): ReactNode {
  const form = useForm({ schema })

  return (
    <RenderFrame
      id='form'
      label='Form (owner)'
      className='relative rounded-xl'
      badgeClassName='top-5 right-5'
    >
      <Card>
        <CardHeader>
          <CardTitle>Create account</CardTitle>
          <CardDescription>
            Rendered by zodify-forms with shadcn/ui components.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form.Root onSubmit={props.onSubmit} className='flex flex-col gap-5'>
            {/* Slots: these two are placed by hand, the rest follows the schema. */}
            <div className='grid grid-cols-2 gap-5'>
              <form.Field name='name' />
              <form.Field name='email' />
            </div>
            <form.Fields except={['name', 'email']} />
            <form.FormError />
            <form.Submit>Create account</form.Submit>
          </form.Root>
        </CardContent>
      </Card>
    </RenderFrame>
  )
})

/** The schema, the form made from it and the render counters. */
export function DemoPanels(): ReactNode {
  const [submitted, setSubmitted] = useState<Account>()

  useEffect(() => watchEvents(), [])

  return (
    <>
      <div className='grid grid-cols-[minmax(0,1.14fr)_minmax(0,1fr)_minmax(0,0.9fr)] items-start gap-6'>
        <Card>
          <CardHeader>
            <CardTitle className='font-mono text-sm'>schema.ts</CardTitle>
            <CardDescription>All the form is made from.</CardDescription>
          </CardHeader>
          <CardContent>
            <Source />
          </CardContent>
        </Card>

        <DemoForm onSubmit={setSubmitted} />

        <Inspector />
      </div>

      {submitted ? (
        <Card
          data-submitted
          className='fixed bottom-6 left-8 w-[380px] shadow-xl ring-1 ring-emerald-500/30'
        >
          <CardHeader>
            <CardTitle className='text-emerald-700'>Submitted</CardTitle>
            <CardDescription>
              The output of the schema: validated and typed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className='font-mono text-[12px] leading-[1.6]'>
              {JSON.stringify(submitted, null, 2)}
            </pre>
          </CardContent>
        </Card>
      ) : null}
    </>
  )
}

/** The demo on a page of its own: what the video is recorded from. */
export function App(): ReactNode {
  return (
    <main className='mx-auto flex min-h-screen max-w-[1400px] flex-col gap-5 px-8 py-6'>
      <header className='flex items-baseline gap-4'>
        <h1 className='flex items-center gap-3 text-2xl font-semibold tracking-tight'>
          zodify-forms
          <Badge variant='outline'>with shadcn/ui</Badge>
        </h1>
        <p className='text-muted-foreground'>
          One Zod schema renders the form. The badges count renders.
        </p>
      </header>

      <DemoPanels />
    </main>
  )
}
