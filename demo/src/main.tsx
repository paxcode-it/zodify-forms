import { createRoot } from 'react-dom/client'

import { App } from '@/App'
import { Site } from '@/site/Site'
import '@/index.css'
import '@/site/site.css'

const root = document.getElementById('root')

if (!root) throw new Error('The page has no #root element.')

const tour = new URLSearchParams(window.location.search).has('tour')

// No <StrictMode>: it renders every component twice in development, and
// this page is about counting renders.
createRoot(root).render(tour ? <App /> : <Site />)

if (tour) void import('@/tour').then(({ runTour }) => runTour())
