# `@kobello-electron/sdk` — Codebase Documentation

This folder explains **every file** in `kobello-package`, why it exists, how it works internally, and how the pieces connect.

## Big-Picture Request Flow

When a web app calls an SDK method (for example `await kobello.files.write('note.md', 'hi')`):

```text
Web App (or kobello-ui)
   │  imports kobello / shell
   ▼
src/index.ts  or  src/shell.ts       ← Public ergonomic API (fills defaults, sets TS overloads)
   │  calls call('files.write', args)
   ▼
src/transport.ts                     ← Checks window.__kobello exists & matches PROTOCOL_VERSION
   │  calls window.__kobello.invoke(method, args)
   ▼
window.__kobello (Bridge)            ← Real Electron preload bridge OR src/mock/ in browser/tests
   │  returns { ok: true, value } or { ok: false, error: { code, message } }
   ▼
src/transport.ts                     ← Validates Response shape; unwraps value or throws KobelloError
   ▼
Web App receives typed Promise result (or catches KobelloError)
```

## Documentation Index

| Doc | Files Covered |
| --- | --- |
| [config.md](./config.md) | `package.json`, `tsconfig.json`, `tsup.config.ts` |
| [protocol.md](./protocol.md) | `src/protocol.ts`, `src/protocol/common.ts`, `src/protocol/app.ts`, `src/protocol/shell.ts`, `src/protocol/events.ts`, `src/protocol/index.ts` |
| [errors-and-transport.md](./errors-and-transport.md) | `src/errors.ts`, `src/transport.ts` |
| [sdk-entrypoints.md](./sdk-entrypoints.md) | `src/index.ts`, `src/shell.ts` |
| [rules.md](./rules.md) | `src/rules.ts` |
| [mock.md](./mock.md) | `src/mock.ts`, `src/mock/index.ts`, `src/mock/dispatch.ts`, `src/mock/storage.ts`, `src/mock/files/helpers.ts`, `src/mock/files/index.ts`, `src/mock/notifications.ts`, `src/mock/shell.ts` |
