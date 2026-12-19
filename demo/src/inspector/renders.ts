/**
 * Counts how often components render, outside React, so that counting does
 * not cause renders of its own. `RenderFrame` reports, `Inspector` reads.
 */

type ComponentRenders = { id: string; label: string; renders: number }

type Rendered = { label: string; renders: number }

type LoggedEvent = {
  /** Its place in the log: the first line is 1. Repeats keep their line. */
  id: number
  /** What the user did: `focus`, `change`, `blur` or `submit`. */
  type: string
  /** Label of the field it happened in. */
  field: string
  /** How many times in a row. */
  times: number
  /** Components that rendered because of it. */
  rendered: Rendered[]
}

type Snapshot = {
  components: ComponentRenders[]
  events: LoggedEvent[]
  /** Every render so far, as a mark for `changedSince`. */
  total: number
}

const MAX_EVENTS = 5

let components = new Map<string, ComponentRenders>()
/** One label per render, in order. */
let history: string[] = []
let events: LoggedEvent[] = []
let current: Snapshot = { components: [], events: [], total: 0 }

const listeners = new Set<() => void>()

const publish = (): void => {
  current = {
    components: [...components.values()].map(entry => ({ ...entry })),
    events,
    total: history.length,
  }

  for (const listener of listeners) listener()
}

/**
 * Reports one render of a component and returns its count so far. Pass
 * `'unmount'` when it leaves the page, so a later mount starts at one.
 */
const recordRender = (
  id: string,
  label: string,
  phase: 'render' | 'unmount' = 'render'
): number => {
  if (phase === 'unmount') {
    components.delete(id)
    publish()

    return 0
  }

  const entry = components.get(id) ?? { id, label, renders: 0 }

  entry.renders += 1
  components.set(id, entry)
  history.push(label)
  publish()

  return entry.renders
}

/** The components that rendered after `mark` (a `total` from a snapshot). */
const changedSince = (mark: number): Rendered[] => {
  const counts = new Map<string, number>()

  for (const label of history.slice(mark)) {
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }

  return [...counts].map(([label, renders]) => ({ label, renders }))
}

const addUp = (a: Rendered[], b: Rendered[]): Rendered[] => {
  const counts = new Map(a.map(({ label, renders }) => [label, renders]))

  for (const { label, renders } of b) {
    counts.set(label, (counts.get(label) ?? 0) + renders)
  }

  return [...counts].map(([label, renders]) => ({ label, renders }))
}

/** Adds an event to the log, newest first. Repeats share one line. */
const logEvent = (event: Omit<LoggedEvent, 'id' | 'times'>): void => {
  const [last, ...rest] = events

  events =
    last && last.type === event.type && last.field === event.field
      ? [
          {
            ...last,
            times: last.times + 1,
            rendered: addUp(last.rendered, event.rendered),
          },
          ...rest,
        ]
      : [{ ...event, id: (last?.id ?? 0) + 1, times: 1 }, ...events].slice(
          0,
          MAX_EVENTS
        )

  publish()
}

const snapshot = (): Snapshot => current

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

const resetRenders = (): void => {
  components = new Map()
  history = []
  events = []
  publish()
}

export type { ComponentRenders, LoggedEvent, Rendered, Snapshot }
export {
  changedSince,
  logEvent,
  recordRender,
  resetRenders,
  snapshot,
  subscribe,
}
