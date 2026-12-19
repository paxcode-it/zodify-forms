import { lazy, type ReactNode, Suspense, useEffect } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { REPO_URL } from './links'
import { Overview } from './Overview'
import { useRoute } from './route'

// The editor and the READMEs are loaded when their page is opened.
const Docs = lazy(() =>
  import('./Docs').then(module => ({ default: module.Docs }))
)
const Playground = lazy(() =>
  import('./Playground').then(module => ({ default: module.Playground }))
)

const LINKS = [
  { href: '#/', label: 'Overview', page: 'overview' },
  { href: '#/playground', label: 'Playground', page: 'playground' },
  { href: '#/docs/zodify-forms', label: 'Docs', page: 'docs' },
] as const

export function Site(): ReactNode {
  const route = useRoute()
  const { page } = route
  const section = route.page === 'docs' ? route.section : undefined
  const name = route.page === 'docs' ? route.name : undefined

  // A new page starts at its top; a section of the docs scrolls itself.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the page changes, not on every render
  useEffect(() => {
    if (!section) window.scrollTo({ top: 0 })
  }, [page, name])

  return (
    <div className='flex min-h-screen flex-col'>
      <header className='sticky top-0 z-20 border-b bg-background/85 backdrop-blur'>
        <nav
          aria-label='Main'
          className='mx-auto flex h-14 max-w-[1400px] items-center gap-1 px-4 sm:px-8'
        >
          <a
            href='#/'
            className='mr-2 font-semibold tracking-tight whitespace-nowrap sm:mr-4'
          >
            zodify-forms
          </a>
          {LINKS.map(link => (
            <a
              key={link.href}
              href={link.href}
              aria-current={page === link.page ? 'page' : undefined}
              className={cn(
                'rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:text-foreground sm:px-2.5',
                page === link.page && 'bg-muted text-foreground'
              )}
            >
              {link.label}
            </a>
          ))}
          <span className='flex-1' />
          <Button asChild variant='ghost' size='sm' className='max-sm:hidden'>
            <a href={REPO_URL}>GitHub</a>
          </Button>
        </nav>
      </header>

      <div className='flex-1'>
        <Suspense fallback={null}>
          {route.page === 'overview' ? <Overview /> : null}
          {route.page === 'playground' ? (
            <Playground code={route.code} />
          ) : null}
          {route.page === 'docs' ? (
            <Docs name={route.name} section={route.section} />
          ) : null}
        </Suspense>
      </div>

      <footer className='border-t'>
        <div className='mx-auto flex max-w-[1400px] flex-wrap gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted-foreground sm:px-8'>
          <span>
            Made by{' '}
            <a
              href='https://paxcode.it'
              className='font-medium text-foreground hover:underline'
            >
              PaxCode
            </a>
          </span>
          <span>MIT licence</span>
          <a href={REPO_URL} className='hover:text-foreground'>
            GitHub
          </a>
          <a
            href='https://www.npmjs.com/package/zodify-forms'
            className='hover:text-foreground'
          >
            npm
          </a>
          <a href='./llms.txt' className='hover:text-foreground'>
            llms.txt
          </a>
          <a href='./llms-full.txt' className='hover:text-foreground'>
            llms-full.txt
          </a>
        </div>
      </footer>
    </div>
  )
}
