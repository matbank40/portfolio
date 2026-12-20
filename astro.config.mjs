import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://matbank.ru',
  base: '/portfolio',
  trailingSlash: 'always',
  output: 'static',
  devToolbar: {enabled: false},
})
