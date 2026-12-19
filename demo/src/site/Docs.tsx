import { type ReactNode, useEffect, useMemo } from 'react'

import { cn } from '@/lib/utils'
import zodToFields from '../../../packages/zod-to-fields/README.md?raw'
import zodifyForms from '../../../packages/zodify-forms/README.md?raw'
import { PACKAGES, type PackageName } from './links'
import { renderMarkdown } from './markdown'

const SOURCES: Record<PackageName, string> = {
  'zodify-forms': zodifyForms,
  'zod-to-fields': zodToFields,
}

/** The README of a package, with its sections in a menu. */
export function Docs(props: {
  name: PackageName
  section?: string
}): ReactNode {
  const { name, section } = props
  const { html, headings } = useMemo(
    () => renderMarkdown(SOURCES[name], name),
    [name]
  )

  // biome-ignore lint/correctness/useExhaustiveDependencies: the element exists once the HTML of this page is in the document
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView()
  }, [section, html])

  return (
    <div className='mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)]'>
      <aside className='lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto'>
        <nav aria-label='Documentation' className='flex flex-col gap-6 text-sm'>
          <div className='flex gap-1 lg:flex-col'>
            {PACKAGES.map(item => (
              <a
                key={item}
                href={`#/docs/${item}`}
                aria-current={item === name ? 'page' : undefined}
                className={cn(
                  'rounded-md px-2.5 py-1.5 font-mono text-[13px] text-muted-foreground hover:text-foreground',
                  item === name && 'bg-muted text-foreground'
                )}
              >
                {item}
              </a>
            ))}
          </div>
          <ul className='hidden flex-col gap-0.5 border-l lg:flex'>
            {headings.map(heading => (
              <li key={heading.id}>
                <a
                  href={`#/docs/${name}/${heading.id}`}
                  className={cn(
                    '-ml-px block border-l border-transparent py-1 pl-3 text-muted-foreground hover:text-foreground',
                    heading.id === section &&
                      'border-foreground text-foreground'
                  )}
                >
                  {heading.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <main
        className='prose max-w-3xl min-w-0'
        // biome-ignore lint/security/noDangerouslySetInnerHtml: the README of this repository, rendered at build time
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}
