import { beforeEach, describe, expect, it } from 'bun:test'
import {
  changedSince,
  logEvent,
  recordRender,
  resetRenders,
  snapshot,
} from './renders'

beforeEach(() => resetRenders())

describe('render counts', () => {
  it('counts the renders of each component, in the order they appeared', () => {
    recordRender('name', 'Name')
    recordRender('email', 'E-mail')
    recordRender('name', 'Name')

    expect(snapshot().components).toEqual([
      { id: 'name', label: 'Name', renders: 2 },
      { id: 'email', label: 'E-mail', renders: 1 },
    ])
  })

  it('returns the new count', () => {
    expect(recordRender('name', 'Name')).toBe(1)
    expect(recordRender('name', 'Name')).toBe(2)
  })

  it('forgets a component that unmounted, so a new mount starts at one', () => {
    recordRender('taxId', 'Tax ID')
    recordRender('taxId', 'Tax ID', 'unmount')

    expect(snapshot().components).toEqual([])
    expect(recordRender('taxId', 'Tax ID')).toBe(1)
  })
})

describe('what an event re-rendered', () => {
  it('lists the components that rendered after a mark', () => {
    recordRender('name', 'Name')
    recordRender('email', 'E-mail')

    const mark = snapshot().total

    recordRender('name', 'Name')
    recordRender('name', 'Name')

    expect(changedSince(mark)).toEqual([{ label: 'Name', renders: 2 }])
  })

  it('logs an event with what it re-rendered', () => {
    logEvent({ type: 'focus', field: 'Name', rendered: [] })

    expect(snapshot().events).toEqual([
      { id: 1, type: 'focus', field: 'Name', times: 1, rendered: [] },
    ])
  })

  it('folds a repeated event into one line and adds the renders up', () => {
    const rendered = [{ label: 'Name', renders: 1 }]

    logEvent({ type: 'change', field: 'Name', rendered })
    logEvent({ type: 'change', field: 'Name', rendered })
    logEvent({ type: 'blur', field: 'Name', rendered })

    expect(snapshot().events).toEqual([
      { id: 2, type: 'blur', field: 'Name', times: 1, rendered },
      {
        id: 1,
        type: 'change',
        field: 'Name',
        times: 2,
        rendered: [{ label: 'Name', renders: 2 }],
      },
    ])
  })

  it('tells subscribers about every change', () => {
    let calls = 0
    const unsubscribe = subscribeOnce(() => {
      calls += 1
    })

    recordRender('name', 'Name')
    logEvent({ type: 'focus', field: 'Name', rendered: [] })
    unsubscribe()
    recordRender('name', 'Name')

    expect(calls).toBe(2)
  })
})

import { subscribe } from './renders'

const subscribeOnce = (listener: () => void): (() => void) =>
  subscribe(listener)
