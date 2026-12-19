/**
 * A scripted walk through the form, for recording the demo video. Open the
 * page with `?tour` to play it. It drives the real controls with the same
 * events a person causes, so the render counts are the real ones.
 */

const sleep = (ms: number): Promise<void> =>
  new Promise(resolve => window.setTimeout(resolve, ms))

const find = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector)

  if (!element) throw new Error(`The tour cannot find "${selector}".`)

  return element
}

const withText = (selector: string, text: string): HTMLElement => {
  const element = [...document.querySelectorAll<HTMLElement>(selector)].find(
    candidate => candidate.textContent?.trim() === text
  )

  if (!element) throw new Error(`The tour cannot find "${text}".`)

  return element
}

const cursor = document.createElement('div')
const caption = document.createElement('div')

const mount = (): void => {
  cursor.innerHTML =
    '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M5 3l14 7.5-6 1.8-2.6 6.2z" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>'
  cursor.style.cssText =
    'position:fixed;left:0;top:0;z-index:100;pointer-events:none;transform:translate(300px,640px);transition:transform 550ms cubic-bezier(.4,0,.2,1);filter:drop-shadow(0 1px 2px rgb(0 0 0/.35))'
  caption.style.cssText =
    'position:fixed;left:50%;top:16px;z-index:100;pointer-events:none;transform:translateX(-50%);padding:9px 22px;border-radius:999px;background:#111;color:#fff;font:500 17px/1.3 "Geist Variable",sans-serif;white-space:nowrap;box-shadow:0 8px 30px rgb(0 0 0/.25);opacity:0;transition:opacity 250ms'
  document.body.append(cursor, caption)

  // The captions take the place of the line under the title.
  find('header p').style.visibility = 'hidden'
}

const say = async (text: string): Promise<void> => {
  caption.style.opacity = '0'
  await sleep(200)
  caption.textContent = text
  caption.style.opacity = '1'
}

const centre = (element: HTMLElement): { x: number; y: number } => {
  const box = element.getBoundingClientRect()

  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

const moveTo = async (element: HTMLElement): Promise<void> => {
  const { x, y } = centre(element)

  cursor.style.transform = `translate(${x}px, ${y}px)`
  await sleep(620)
}

const pulse = (): void => {
  cursor.animate([{ scale: '1' }, { scale: '0.8' }, { scale: '1' }], {
    duration: 220,
  })
}

const pointer = (element: HTMLElement, type: string): void => {
  const { x, y } = centre(element)

  element.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerType: 'mouse',
      button: 0,
      clientX: x,
      clientY: y,
    })
  )
}

const click = async (element: HTMLElement): Promise<void> => {
  await moveTo(element)
  pulse()
  element.focus()
  element.click()
  await sleep(350)
}

const setValue = Object.getOwnPropertyDescriptor(
  HTMLInputElement.prototype,
  'value'
)?.set

const type = async (selector: string, text: string): Promise<void> => {
  const input = find<HTMLInputElement>(selector)

  await moveTo(input)
  pulse()
  input.focus()
  await sleep(250)

  for (const character of text) {
    setValue?.call(input, input.value + character)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await sleep(55 + Math.random() * 45)
  }

  await sleep(350)
}

/** Opens a select with the mouse and picks an option, as Radix expects. */
const choose = async (trigger: HTMLElement, option: string): Promise<void> => {
  await moveTo(trigger)
  pulse()
  trigger.focus()
  pointer(trigger, 'pointerdown')
  await sleep(450)

  const item = withText('[role=option]', option)

  await moveTo(item)
  pointer(item, 'pointermove')
  await sleep(250)
  pulse()
  pointer(item, 'pointerup')
  await sleep(450)
}

const play = async (): Promise<void> => {
  mount()
  await sleep(600)

  await say('One Zod schema renders a complete shadcn/ui form')
  await moveTo(find('pre'))
  await sleep(2200)

  await say('Typing renders nothing: the counters stay at 1')
  await type('input[name=name]', 'Ada Lovelace')
  await type('input[name=email]', 'ada@example.com')
  await sleep(1300)

  await say('A select renders once, when its value changes')
  await choose(find('[role=combobox]'), 'Designer')
  await sleep(700)

  await say('Conditional fields come from z.discriminatedUnion()')
  await click(withText('[role=radiogroup] label', 'Company'))
  await sleep(1500)

  await say('Messages come from the schema, and render only their field')
  await click(find('button[type=submit]'))
  await sleep(1900)

  await type('input[name="account.company"]', 'Analytical Engines')
  await type('input[name="account.taxId"]', 'GB123456789')
  await sleep(500)

  await say('onSubmit gets validated, typed values')
  await click(find('button[type=submit]'))
  await sleep(2600)

  await say('npm install zodify-forms')
  await sleep(2600)
}

declare global {
  interface Window {
    /** Set by the tour so that a recorder knows when to stop. */
    tour?: { start: () => Promise<void>; done: boolean }
  }
}

/** `?tour` plays at once, `?tour=manual` waits for `window.tour.start()`. */
export const runTour = async (): Promise<void> => {
  const tour = {
    done: false,
    start: async (): Promise<void> => {
      await play()
      tour.done = true
    },
  }

  window.tour = tour

  if (new URLSearchParams(window.location.search).get('tour') !== 'manual') {
    await tour.start()
  }
}
