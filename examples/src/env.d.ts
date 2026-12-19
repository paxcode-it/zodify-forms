/// <reference types="vite/client" />

// vue-tsc and svelte-check each understand their own files. These fallbacks
// let one tool type-check a file that imports the other framework's component.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'

  const component: DefineComponent<Record<string, unknown>>
  export default component
}

declare module '*.svelte' {
  import type { Component } from 'svelte'

  const component: Component<Record<string, unknown>>
  export default component
}
