# Project Configuration Files

This covers the 3 root configuration files that control how `@kobello-electron/sdk` is type-checked, built, tested, and consumed by other repos.

---

## `package.json`

### What it does
Defines package metadata, scripts, dev tools, and **which files external consumers are allowed to import**.

### Key settings explained
- **`"type": "module"`**: Marks the package as native ES Modules (`import`/`export`), which Vite and modern bundlers tree-shake natively.
- **`"sideEffects": false`**: Tells bundlers (like Vite/webpack) that importing this package doesn't mutate global state on load, so unused exports can be safely stripped.
- **`"exports"`**: Exposes 4 strict public entry points:
  - `.` (`@kobello-electron/sdk`) → `dist/index.js` + `dist/index.d.ts` (for normal Kobello web apps)
  - `./shell` (`@kobello-electron/sdk/shell`) → `dist/shell.js` + `dist/shell.d.ts` (for `kobello-ui`)
  - `./mock` (`@kobello-electron/sdk/mock`) → `dist/mock.js` + `dist/mock.d.ts` (for tests & browser dev)
  - `./protocol` (`@kobello-electron/sdk/protocol`) → `dist/protocol.js` + `dist/protocol.d.ts` (for Electron main in `kobello-electron-api`)
  - Because `"exports"` is defined, internal files like `transport.ts` or `rules.ts` cannot be imported from outside.
- **`"files": ["dist"]`**: Only the compiled `dist/` folder is published to npm (not raw `src/` or `doc/`).
- **Zero runtime `dependencies`**: Everything (`typescript`, `tsup`, `vitest`) lives in `devDependencies` so web apps installing the SDK add almost zero bundle weight.
- **`scripts`**:
  - `npm run typecheck` → runs `tsc --noEmit` (strict type checking only)
  - `npm run build` → runs `tsup` (compiles `dist/*.js` and `dist/*.d.ts`)
  - `npm test` → runs `vitest run` (unit tests)

---

## `tsconfig.json`

### What it does
Configures the TypeScript compiler for type-checking `src/`.

### Key settings explained
- **`"target": "ES2022"` & `"module": "ESNext"`**: Targets modern JavaScript supported by Chromium/Electron and modern browsers.
- **`"moduleResolution": "bundler"`**: Matches how `tsup` and Vite resolve extensionless ESM imports and barrel folders (`./files` → `./files/index.ts`).
- **`"strict": true`**: Turns on all strict TypeScript safety checks (`strictNullChecks`, `noImplicitAny`, etc.).
- **`"noUncheckedIndexedAccess": true`**: Indexing arrays or records (`arr[0]`, `obj[key]`) includes `undefined` in the type, preventing silent runtime crashes.
- **`"isolatedModules": true`**: Ensures every file can be transpiled independently by `tsup`/esbuild (enforces `import type` for type-only imports).
- **`"noEmit": true`**: `tsc` only checks types; `tsup` handles emitting `dist/`.

---

## `tsup.config.ts`

### What it does
Configures `tsup` (powered by esbuild) to bundle the 4 public entry points into `dist/`.

### Key settings explained
- **`entry`**: `['src/index.ts', 'src/shell.ts', 'src/mock.ts', 'src/protocol.ts']` — produces one `.js` + `.d.ts` pair per entry point in `dist/`.
- **`format: ['esm']`**: Outputs clean ESM only.
- **`dts: true`**: Generates TypeScript `.d.ts` declaration files so consumers get full autocomplete and type safety.
- **`clean: true`**: Wipes old files in `dist/` before every build so stale artifacts never linger.
- **`target: 'es2022'`**: Matches `tsconfig.json`.
