/**
 * Vite build configuration.
 *
 * The demo has two pages: the start menu (index.html) and the map (map.html).
 * Both are declared as entry points so that each one is built as its own HTML page.
 * Entry paths are relative to the project root, where Vite is always run.
 * The relative base lets the build run from any folder, such as the
 * demos/ZBE_Spain/ path of the personal website or a local preview.
 *
 * Tests skip local-data/, where local checks against the real services may live.
 */
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        menu: 'index.html',
        map: 'map.html',
      },
    },
  },
  test: {
    exclude: [...configDefaults.exclude, 'local-data/**'],
  },
})
