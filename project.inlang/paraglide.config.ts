import { defineConfig } from '@inlang/paraglide-js'

// Read by the Vite plugin and by the CLI (npm run typecheck).
export default defineConfig({
  cookieName: 'wh_lang',
  // URLs are the same in every language.
  strategy: ['cookie', 'preferredLanguage', 'baseLocale'],
})
