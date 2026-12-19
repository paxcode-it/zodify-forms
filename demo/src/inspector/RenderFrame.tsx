import { type ReactNode, useLayoutEffect, useRef } from 'react'

import { recordRender } from './renders'

/** Renders in the first moments are the page loading, not worth a flash. */
const QUIET_UNTIL = performance.now() + 600

const FLASH: Keyframe[] = [
  {
    boxShadow: '0 0 0 2px var(--flash)',
    backgroundColor: 'var(--flash-soft)',
  },
  { boxShadow: '0 0 0 2px transparent', backgroundColor: 'transparent' },
]

/**
 * Shows how often its children render: a badge with the count, and a flash
 * on every render. The count is written to the DOM directly, so showing it
 * does not render anything.
 */
export function RenderFrame(props: {
  id: string
  label: string
  children: ReactNode
  /** Replaces the classes of the frame, for a frame around a whole card. */
  className?: string
  /** Where the badge sits. Default: on the top edge, at the right. */
  badgeClassName?: string
}): ReactNode {
  const { id, label } = props
  const frame = useRef<HTMLDivElement>(null)
  const badge = useRef<HTMLSpanElement>(null)

  // No dependency list: this has to run after every render.
  useLayoutEffect(() => {
    const renders = recordRender(id, label)

    if (badge.current) {
      badge.current.textContent = `${renders} ${renders === 1 ? 'render' : 'renders'}`
    }

    if (performance.now() > QUIET_UNTIL) {
      frame.current?.animate(FLASH, { duration: 700, easing: 'ease-out' })
    }
  })

  useLayoutEffect(
    () => () => void recordRender(id, label, 'unmount'),
    [id, label]
  )

  return (
    <div
      ref={frame}
      data-render-id={id}
      data-render-label={label}
      className={props.className ?? 'relative -m-2 rounded-xl p-2'}
    >
      <span
        ref={badge}
        className={`absolute z-10 rounded-full border border-amber-200 bg-amber-50 px-2 font-mono text-[10px] leading-[18px] font-medium text-amber-900 tabular-nums ${props.badgeClassName ?? '-top-2.5 right-1'}`}
      />
      {props.children}
    </div>
  )
}
