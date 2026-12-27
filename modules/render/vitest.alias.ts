import { fileURLToPath } from 'node:url'

const from = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/** Lets Vitest find "@/" imports, as tsconfig.json does for others. */
export const alias = {
  '@/e2e': from('./e2e'),
  '@/examples': from('../../examples'),
  '@/shared': from('../../shared'),
  '@/test/media': from('../../test/media'),
  '@': from('./src'),
}
