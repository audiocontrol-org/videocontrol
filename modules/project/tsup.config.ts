import type { Options } from 'tsup'

const options: Options = {
  entry: { index: 'src/index.ts', cli: 'src/cli.ts' },
  format: ['esm'],
  clean: true,
  // Nobody who installs this package has the ones that are only used here
  noExternal: [/^@videocontrol\//],
  dts: {
    entry: { index: 'src/index.ts' },
    resolve: [/^@videocontrol\//],
    compilerOptions: { allowImportingTsExtensions: false },
  },
}

export default options
