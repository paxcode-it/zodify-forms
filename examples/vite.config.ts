import { svelte } from '@sveltejs/vite-plugin-svelte'
import { svelteTesting } from '@testing-library/svelte/vite'
import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), vue(), svelte(), svelteTesting()],
  test: {
    environment: 'happy-dom',
    // Testing Library unmounts between tests through the global `afterEach`.
    globals: true,
  },
})
