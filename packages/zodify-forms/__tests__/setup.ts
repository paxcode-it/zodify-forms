import { GlobalRegistrator } from '@happy-dom/global-registrator'

GlobalRegistrator.register()

// Loaded after the DOM exists, because Testing Library reads `document` when
// it is imported.
const { cleanup } = await import('@testing-library/react')
const { afterEach } = await import('bun:test')

afterEach(cleanup)
