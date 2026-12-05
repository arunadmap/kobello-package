import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/shell.ts', 'src/mock.ts', 'src/protocol.ts'],
  format: ['esm'],
  dts: true,
  clean: true,
  target: 'es2022',
});