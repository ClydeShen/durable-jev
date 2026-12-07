import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['{apps,packages,domains,tools,eval}/**/src/**/*.test.ts'],
    passWithNoTests: true,
  },
})
