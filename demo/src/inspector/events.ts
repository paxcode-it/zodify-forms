import { changedSince, logEvent, snapshot } from './renders'

type Pending = { type: string; field: string; mark: number; timer: number }

const CHOICES = '[role=switch], [role=checkbox], [role=radio]'
/** The list of a select opens outside the form, in a portal. */
const POPUP = '[role=listbox]'

const fieldOf = (target: EventTarget | null): string | undefined =>
  target instanceof Element
    ? (target.closest<HTMLElement>('[data-render-label]')?.dataset
        .renderLabel ?? undefined)
    : undefined

const inPopup = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(POPUP) !== null

/**
 * Logs what the user does in the form and which components rendered because
 * of it. Listens in the capture phase, before React handles the event, so
 * everything that renders afterwards belongs to that event.
 */
export const watchEvents = (): (() => void) => {
  let pending: Pending | undefined

  const finish = (): void => {
    if (!pending) return

    const { type, field, mark, timer } = pending

    window.clearTimeout(timer)
    pending = undefined
    logEvent({ type, field, rendered: changedSince(mark) })
  }

  const start = (
    type: string,
    field: string | undefined,
    wait = 80,
    mark = snapshot().total
  ): void => {
    // The next event closes the one before it.
    finish()

    if (field === undefined) return

    pending = { type, field, mark, timer: window.setTimeout(finish, wait) }
  }

  const onFocus = (event: FocusEvent): void => {
    // A failed submit moves focus to the first invalid field. That is part
    // of the submit, not something the user did.
    if (pending?.type === 'submit') return
    if (inPopup(event.target) || inPopup(event.relatedTarget)) {
      finish()

      return
    }

    start(event.type === 'focusin' ? 'focus' : 'blur', fieldOf(event.target))
  }

  const onInput = (event: Event): void => {
    const { target } = event
    const typed =
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLInputElement &&
        target.type !== 'checkbox' &&
        target.type !== 'radio')

    if (typed) start('change', fieldOf(target))
  }

  // A select renders when an option is picked, and reports the change
  // afterwards. The renders are counted from the pick.
  let picked: number | undefined

  const onPick = (event: Event): void => {
    const isKey = event instanceof KeyboardEvent
    const picks = !isKey || event.key === 'Enter' || event.key === ' '

    if (picks && inPopup(event.target)) picked = snapshot().total
  }

  const onChange = (event: Event): void => {
    if (event.target instanceof HTMLSelectElement) {
      start('change', fieldOf(event.target), 80, picked)
      picked = undefined
    }
  }

  const onClick = (event: Event): void => {
    const { target } = event

    if (target instanceof Element && target.closest(CHOICES)) {
      start('change', fieldOf(target))
    }
  }

  // Validation runs after the event, so a submit waits longer.
  const onSubmit = (): void => start('submit', 'Form', 400)

  const listeners: Array<[string, EventListener]> = [
    ['focusin', onFocus as EventListener],
    ['focusout', onFocus as EventListener],
    ['input', onInput],
    ['pointerup', onPick],
    ['keydown', onPick],
    ['change', onChange],
    ['click', onClick],
    ['submit', onSubmit],
  ]

  for (const [type, listener] of listeners) {
    document.addEventListener(type, listener, { capture: true })
  }

  return () => {
    finish()

    for (const [type, listener] of listeners) {
      document.removeEventListener(type, listener, { capture: true })
    }
  }
}
