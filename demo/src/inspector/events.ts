import { changedSince, logEvent, snapshot } from './renders'

type Pending = { type: string; field: string; mark: number; timer: number }

const CHOICES = '[role=switch], [role=checkbox], [role=radio]'
/** The list of a select opens outside the form, in a portal. */
const POPUP = '[role=listbox]'
const OPEN_SELECT = '[role=combobox][aria-expanded=true]'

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

  const start = (type: string, field: string | undefined, wait = 80): void => {
    // The next event closes the one before it.
    finish()

    if (field === undefined) return

    pending = {
      type,
      field,
      mark: snapshot().total,
      timer: window.setTimeout(finish, wait),
    }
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

  // An option of an open select: the list is outside the form, so the field
  // is the one whose trigger is open.
  const onPick = (event: Event): void => {
    const isKey = event instanceof KeyboardEvent
    const picks = !isKey || event.key === 'Enter' || event.key === ' '

    if (picks && inPopup(event.target)) {
      start('change', fieldOf(document.querySelector(OPEN_SELECT)))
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
