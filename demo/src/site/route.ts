import { useSyncExternalStore } from 'react'

import { PACKAGES, type PackageName } from './links'

/** A page of the site, read from the part of the address after `#`. */
export type Route =
  | { page: 'overview' }
  | { page: 'playground'; code?: string }
  | { page: 'docs'; name: PackageName; section?: string }

const subscribe = (notify: () => void): (() => void) => {
  window.addEventListener('hashchange', notify)

  return () => window.removeEventListener('hashchange', notify)
}

/** `#/docs/zodify-forms/arrays` is the "Arrays" section of that README. */
export const parseRoute = (hash: string): Route => {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?')
  const [page, name, section] = path.split('/')

  if (page === 'playground') {
    const code = new URLSearchParams(query).get('code')

    return code ? { page, code } : { page }
  }

  if (page === 'docs') {
    const known = PACKAGES.find(item => item === name) ?? PACKAGES[0]

    return section ? { page, name: known, section } : { page, name: known }
  }

  return { page: 'overview' }
}

export const useRoute = (): Route => {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)

  return parseRoute(hash)
}
