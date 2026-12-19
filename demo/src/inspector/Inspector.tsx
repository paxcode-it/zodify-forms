import { type ReactNode, useSyncExternalStore } from 'react'

import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { type LoggedEvent, snapshot, subscribe } from './renders'

const times = (count: number): string => (count > 1 ? ` ×${count}` : '')

/** How many names fit on one line of the log. */
const NAMED = 2

function Rendered({ event }: { event: LoggedEvent }): ReactNode {
  if (event.rendered.length === 0) return 'nothing rendered'

  const more = event.rendered.length - NAMED

  return (
    <>
      rendered{' '}
      {event.rendered.slice(0, NAMED).map(({ label, renders }, index) => (
        <span key={label}>
          {index > 0 ? ', ' : ''}
          <span className='font-medium text-foreground'>{label}</span>
          {times(renders)}
        </span>
      ))}
      {more > 0 ? ` and ${more} more` : ''}
    </>
  )
}

/** Live render counts and the last events. Lives outside the form. */
export function Inspector(): ReactNode {
  const { components, events } = useSyncExternalStore(subscribe, snapshot)
  const most = Math.max(1, ...components.map(component => component.renders))

  return (
    <div className='flex flex-col gap-6'>
      <Card>
        <CardHeader>
          <CardTitle>Renders</CardTitle>
          <CardDescription>The first render included.</CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-1 text-sm'>
          {components.map(component => (
            <div key={component.id} className='flex items-center gap-3'>
              <span className='w-36 shrink-0 truncate'>{component.label}</span>
              <span className='h-1.5 flex-1 overflow-hidden rounded-full bg-muted'>
                <span
                  className='block h-full rounded-full bg-amber-400 transition-[width] duration-200'
                  style={{ width: `${(component.renders / most) * 100}%` }}
                />
              </span>
              <span className='w-6 text-right font-mono text-xs tabular-nums'>
                {component.renders}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Events</CardTitle>
          <CardDescription>
            What happened, and what it rendered.
          </CardDescription>
        </CardHeader>
        <CardContent className='flex h-[236px] flex-col gap-2.5 overflow-hidden text-sm'>
          {events.length === 0 ? (
            <p className='text-muted-foreground'>
              Focus a field or type in it.
            </p>
          ) : null}
          {events.map(event => (
            <div key={event.id} className='flex items-start gap-2.5'>
              <Badge
                variant='secondary'
                className='w-16 justify-center font-mono'
              >
                {event.type}
              </Badge>
              <div className='min-w-0 leading-5'>
                <p className='truncate font-medium'>
                  {event.field}
                  <span className='font-normal text-muted-foreground'>
                    {times(event.times)}
                  </span>
                </p>
                <p className='truncate text-[13px] text-muted-foreground'>
                  <Rendered event={event} />
                </p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
