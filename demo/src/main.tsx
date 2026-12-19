import { createRoot } from 'react-dom/client'

import { App } from '@/App'
import '@/index.css'

const root = document.getElementById('root')

if (!root) throw new Error('The page has no #root element.')

// No <StrictMode>: it renders every component twice in development, and
// this page is about counting renders.
createRoot(root).render(<App />)

if (new URLSearchParams(window.location.search).has('tour')) {
  void import('@/tour').then(({ runTour }) => runTour())
}
