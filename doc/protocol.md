# Protocol Files (`src/protocol.ts` & `src/protocol/*`)

The protocol layer is **pure TypeScript types + 1 constant (`PROTOCOL_VERSION`)**. It contains zero runtime logic. Both the SDK (renderer) and the Electron host (`kobello-electron-api`) import these types so both sides are guaranteed at compile time to agree on method names, arguments, return types, events, and errors.

---

## `src/protocol/common.ts`

### What it owns
Core primitives and the low-level IPC wire envelope shared by every domain.

### How it works
- **`PROTOCOL_VERSION = 1`**: Stamped on `window.__kobello.v` by Electron's preload script. Checked by `src/transport.ts` before every call so an old desktop app + new web app fail fast with `UNSUPPORTED` instead of crashing weirdly.
- **`JsonValue`**: Recursive type representing valid JSON (`string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }`). Prevents passing functions, class instances, or `undefined` into `storage.set()`.
- **`Permission`**: `'storage' | 'files' | 'notifications' | 'links'` — the exact permission strings an app can request in `/kobello.json`.
- **`ErrorCode`**: Machine-readable error codes (`NOT_AVAILABLE`, `PERMISSION_DENIED`, `INVALID_ARGUMENT`, `NOT_FOUND`, `ALREADY_EXISTS`, `QUOTA_EXCEEDED`, `RATE_LIMITED`, `NETWORK_ERROR`, `UNSUPPORTED`, `INTERNAL`).
- **`Response<T>`**: Discriminated union `{ ok: true; value: T } | { ok: false; error: { code, message } }`. Electron Main **never throws** across IPC because Electron strips custom error properties like `.code`; instead, Main returns `Response<T>` and `src/transport.ts` reconstructs `KobelloError`.
- **`Bridge` & `declare global { var __kobello }`**: Defines the tiny frozen object (`{ v, invoke, on }`) that Electron's preload script attaches to `window.__kobello`. Typing it as `Bridge | undefined` forces code to handle running outside Kobello.

---

## `src/protocol/app.ts`

### What it owns
Data structures and IPC methods available to third-party Kobello web apps.

### How it works
- Defines `HostInfo`, `AppInfo`, `FileInfo`, and `NotificationOptions`.
- Defines **`AppMethods`**: maps every app method name (e.g. `'storage.get'`, `'files.write'`, `'notifications.show'`, `'links.open'`) to `{ args, result }`.
- This map powers TypeScript's automatic argument and return-type inference inside `call()` in `src/transport.ts`.

---

## `src/protocol/shell.ts`

### What it owns
Data structures and privileged IPC methods restricted to the Shell UI (`kobello-ui`, running as `kobello.shell`).

### How it works
- Defines `AppManifest` (the shape of `/kobello.json`), `InstalledApp` (sidebar entries), `InspectResult` (`kobello-app` vs plain `website`), and `Bounds` (CSS pixel rectangle for positioning a `WebContentsView`).
- Defines **`ShellMethods`**: `'shell.apps.*'` (`list`, `inspect`, `install`, `update`, `uninstall`) and `'shell.views.*'` (`show`, `hideAll`, `reload`, `close`).

---

## `src/protocol/events.ts`

### What it owns
Unsolicited push events sent from Electron Main → Renderer over `kobello:event`.

### How it works
- **`Events`** maps each event name to its payload type:
  - `'notification.clicked'` → `{ id: string; tag?: string }`
  - `'shell.shortcut'` → `{ number: number }` (for `Ctrl/Cmd+1–9`)
- **`EventName = keyof Events`** constrains `listen()` in `src/transport.ts` so event names and payload types can never drift out of sync.

---

## `src/protocol/index.ts`

### What it owns
The barrel module that combines all protocol sub-files into one unified contract.

### How it works
- Re-exports everything from `common.ts`, `app.ts`, `shell.ts`, and `events.ts`.
- Merges **`Methods = AppMethods & ShellMethods`** and exports **`Method = keyof Methods`**.
- When Milestone 6 (AI App Builder) is added later, you simply create `src/protocol/ai.ts` and extend `Methods = AppMethods & ShellMethods & AiMethods`.

---

## `src/protocol.ts`

### What it owns
1-line public entry point (`export * from './protocol/index'`) for `tsup.config.ts` so `dist/protocol.js` and `dist/protocol.d.ts` match `package.json`'s `"./protocol"` export.
