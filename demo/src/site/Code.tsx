import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import json from 'highlight.js/lib/languages/json'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import { Check, Copy } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

hljs.registerLanguage('bash', bash)
hljs.registerLanguage('json', json)
hljs.registerLanguage('typescript', typescript)
hljs.registerLanguage('xml', xml)

const LANGUAGES: Record<string, string> = {
  bash: 'bash',
  sh: 'bash',
  html: 'xml',
  json: 'json',
  js: 'typescript',
  jsx: 'typescript',
  ts: 'typescript',
  tsx: 'typescript',
}

/** Code as highlighted HTML. Text in a language without rules is escaped. */
export const highlight = (code: string, language = ''): string => {
  const known = LANGUAGES[language]

  return known
    ? hljs.highlight(code, { language: known }).value
    : code
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
}

export function CopyButton(props: {
  text: string
  label: string
  className?: string
}): ReactNode {
  const [copied, setCopied] = useState(false)

  return (
    <Button
      type='button'
      variant='ghost'
      size='icon-sm'
      aria-label={copied ? 'Copied' : props.label}
      className={props.className}
      onClick={() => {
        void navigator.clipboard.writeText(props.text).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        })
      }}
    >
      {copied ? <Check /> : <Copy />}
    </Button>
  )
}

/** A block of code with a button that copies it. */
export function Code(props: {
  code: string
  language?: string
  className?: string
}): ReactNode {
  return (
    <div className={cn('group relative', props.className)}>
      <pre className='overflow-x-auto rounded-lg border bg-muted/40 p-4 font-mono text-[13px] leading-relaxed'>
        <code
          // biome-ignore lint/security/noDangerouslySetInnerHtml: produced by the highlighter from text of this repository
          dangerouslySetInnerHTML={{
            __html: highlight(props.code, props.language),
          }}
        />
      </pre>
      <CopyButton
        text={props.code}
        label='Copy the code'
        className='absolute top-2 right-2 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100'
      />
    </div>
  )
}

/** One command on one line, always with its copy button. */
export function Command(props: { command: string }): ReactNode {
  return (
    <div className='flex items-center gap-2 rounded-lg border bg-muted/40 py-1.5 pr-1.5 pl-4 font-mono text-[13px]'>
      <span className='text-muted-foreground select-none'>$</span>
      <code className='flex-1 overflow-x-auto whitespace-nowrap'>
        {props.command}
      </code>
      <CopyButton text={props.command} label='Copy the command' />
    </div>
  )
}
