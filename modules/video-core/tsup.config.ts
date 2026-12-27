import { defineConfig } from 'tsup'

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/audio/index.ts',
    'src/recording/index.ts',
    'src/types/index.ts',
  ],
  format: ['esm'],
  // One copy of each class, whichever entry point imports it
  splitting: true,
  clean: true,
  dts: {
    compilerOptions: {
      composite: false,
      incremental: false,
      allowImportingTsExtensions: false,
    },
  },
})
