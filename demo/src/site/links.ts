/** Where the site is published. The registry command needs the full address. */
export const SITE_URL = 'https://paxcode-it.github.io/zodify-forms'

export const REPO_URL = 'https://github.com/paxcode-it/zodify-forms'

/** The packages the site documents, with the folder each README lives in. */
export const PACKAGES = ['zodify-forms', 'zod-to-fields'] as const

export type PackageName = (typeof PACKAGES)[number]

export const REGISTRY_COMMAND = `npx shadcn@latest add ${SITE_URL}/r/zodify-forms.json`

export const INSTALL_COMMAND = 'npm install zodify-forms react-hook-form zod'
