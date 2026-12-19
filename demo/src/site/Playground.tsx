import { javascript } from '@codemirror/lang-javascript'
import CodeMirror from '@uiw/react-codemirror'
import { Link2 } from 'lucide-react'
import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { z } from 'zod'
import { describeSchema, formValues } from 'zod-to-fields'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { forms } from '@/forms'
import { cn } from '@/lib/utils'
import { Code } from './Code'
import { decodeCode, encodeCode, evaluate } from './evaluate'
import { PRESETS } from './presets'

const FIRST = PRESETS[0]?.code ?? ''

/** A value as JSON for reading: a file by its name and size. */
const readable = (value: unknown): string =>
  JSON.stringify(
    value,
    (_key, item: unknown) =>
      item instanceof File ? `File(${item.name}, ${item.size} bytes)` : item,
    2
  ) ?? 'undefined'

/** The value a moment after it stopped changing. */
const useSettled = <Value,>(value: Value, delay: number): Value => {
  const [settled, setSettled] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay)

    return () => clearTimeout(timer)
  }, [value, delay])

  return settled
}

function Problem(props: { title: string; message: string }): ReactNode {
  return (
    <div
      role='alert'
      className='flex flex-col gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm'
    >
      <strong className='font-medium text-destructive'>{props.title}</strong>
      <span className='leading-relaxed'>{props.message}</span>
    </div>
  )
}

/** Shows what a schema that cannot be rendered says about itself. */
class Boundary extends Component<
  { children: ReactNode },
  { message?: string }
> {
  override state: { message?: string } = {}

  static getDerivedStateFromError(error: unknown): { message: string } {
    return { message: error instanceof Error ? error.message : String(error) }
  }

  override componentDidCatch(_error: unknown, _info: ErrorInfo): void {
    // The message is on screen; nothing else to report.
  }

  override render(): ReactNode {
    return this.state.message === undefined ? (
      this.props.children
    ) : (
      <Problem
        title='This schema cannot be a form yet'
        message={this.state.message}
      />
    )
  }
}

function LiveForm(props: { schema: z.ZodType }): ReactNode {
  const [submitted, setSubmitted] = useState<string>()

  return (
    <div className='flex flex-col gap-6'>
      <forms.Form
        schema={props.schema}
        onSubmit={values => setSubmitted(readable(values))}
        className='flex flex-col gap-5'
      />
      {submitted === undefined ? null : (
        <div className='flex flex-col gap-2' data-submitted>
          <h3 className='text-sm font-medium text-emerald-700'>
            Submitted: the output of the schema
          </h3>
          <Code code={submitted} language='json' />
        </div>
      )}
    </div>
  )
}

/** The field nodes or the form state of a schema, or why there are none. */
function Described(props: {
  schema: z.ZodType
  read: (schema: z.ZodType) => unknown
}): ReactNode {
  const text = useMemo(() => {
    try {
      return { code: readable(props.read(props.schema)) }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  }, [props.schema, props.read])

  return text.code === undefined ? (
    <Problem title='This schema cannot be described' message={text.error} />
  ) : (
    <Code code={text.code} language='json' />
  )
}

export function Playground(props: { code?: string | undefined }): ReactNode {
  const [code, setCode] = useState(
    () => (props.code ? decodeCode(props.code) : undefined) ?? FIRST
  )
  const settled = useSettled(code, 350)
  const result = useMemo(() => evaluate(settled), [settled])
  const preset = PRESETS.find(item => item.code === code)

  return (
    <main className='mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-10 sm:px-8'>
      <div className='flex max-w-2xl flex-col gap-2'>
        <h1 className='text-3xl font-semibold tracking-tight'>Playground</h1>
        <p className='text-muted-foreground'>
          Edit the schema on the left. The form on the right is rendered by
          zodify-forms with shadcn/ui components, and nothing but the schema
          describes it.
        </p>
      </div>

      <div className='flex flex-wrap items-center gap-2'>
        {PRESETS.map(item => (
          <Button
            key={item.name}
            type='button'
            size='sm'
            variant={item === preset ? 'default' : 'outline'}
            aria-pressed={item === preset}
            onClick={() => setCode(item.code)}
          >
            {item.title}
          </Button>
        ))}
        <span className='flex-1' />
        <Button
          type='button'
          size='sm'
          variant='ghost'
          onClick={() => {
            const { origin, pathname } = window.location
            const link = `${origin}${pathname}#/playground?code=${encodeCode(code)}`

            window.history.replaceState(null, '', link)
            void navigator.clipboard.writeText(link)
          }}
        >
          <Link2 /> Copy a link to this schema
        </Button>
      </div>

      <div className='grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2'>
        <Card className='overflow-hidden lg:sticky lg:top-20'>
          <CardHeader>
            <CardTitle className='font-mono text-sm'>schema.js</CardTitle>
            <CardDescription>
              <code>z</code> is in scope. Name the schema <code>schema</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className='px-0 pb-0'>
            <CodeMirror
              value={code}
              onChange={setCode}
              extensions={[javascript()]}
              basicSetup={{ foldGutter: false, highlightActiveLine: false }}
              aria-label='Schema'
              maxHeight='70vh'
              className='border-t'
            />
          </CardContent>
        </Card>

        <Tabs defaultValue='form' className='min-w-0'>
          <TabsList>
            <TabsTrigger value='form'>Form</TabsTrigger>
            <TabsTrigger value='nodes'>Field nodes</TabsTrigger>
            <TabsTrigger value='state'>Form state</TabsTrigger>
          </TabsList>

          {result.schema === undefined ? (
            <Problem title='The code does not run' message={result.error} />
          ) : (
            <>
              <TabsContent value='form'>
                <Card>
                  <CardContent className={cn(settled !== code && 'opacity-60')}>
                    {/* A new schema is a new form: nothing of the old one is kept. */}
                    <Boundary key={settled}>
                      <LiveForm schema={result.schema} />
                    </Boundary>
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value='nodes'>
                <p className='mb-3 text-sm text-muted-foreground'>
                  What <code>describeSchema(schema)</code> from zod-to-fields
                  returns: plain data that any renderer can use.
                </p>
                <Described schema={result.schema} read={describeSchema} />
              </TabsContent>
              <TabsContent value='state'>
                <p className='mb-3 text-sm text-muted-foreground'>
                  What <code>formValues(schema)</code> returns: the values an
                  empty form starts with. Inputs hold text.
                </p>
                <Described schema={result.schema} read={formValues} />
              </TabsContent>
            </>
          )}
        </Tabs>
      </div>
    </main>
  )
}
