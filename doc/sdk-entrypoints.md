# Public SDK Entry Points (`src/index.ts` & `src/shell.ts`)

These two files wrap `call()` and `listen()` from `src/transport.ts` into friendly, developer-facing APIs.

---

## `src/index.ts` (`@kobello-electron/sdk`)

### What it does
The main entry point imported by third-party Kobello web apps (`import { kobello } from '@kobello-electron/sdk'`).

### How it works
- **Re-exports**: Exports `KobelloError`, `isKobelloError`, and app-facing types (`AppInfo`, `ErrorCode`, `FileInfo`, `HostInfo`, `JsonValue`, `NotificationOptions`, `Permission`) so app developers only need one import.
- **`SDK_VERSION`**: Exposed as `kobello.version` (kept in sync with `package.json`).
- **`kobello.isAvailable()`**: Synchronous boolean check (`getBridge() !== undefined`) so apps can detect whether they're inside Kobello or a normal browser.
- **`kobello.host()` & `kobello.app.info()`**: Always allowed (no manifest permission needed).
- **`kobello.storage`**: Generic `get<T>(key)` (defaults `T = JsonValue`), `set`, `delete`, `keys`, `clear`.
- **`kobello.files`**:
  - `read()` uses **TypeScript function overloads** so `read('a.txt')` returns `Promise<string>`, `read('a.bin', { encoding: 'binary' })` returns `Promise<Uint8Array>`, and runtime-variable `encoding` returns `Promise<string | Uint8Array>`.
  - Normalizes defaults (`encoding ?? 'utf8'`, `createDirs ?? false`, `dir = ''`) before sending over IPC so the Electron host always receives explicit arguments.
- **`kobello.notifications`**: `show(options)` returns the notification ID; `onClick(cb)` subscribes to `'notification.clicked'` and returns an unsubscribe function.
- **`kobello.links`**: `open(url)` asks the host to open `http:`, `https:`, or `mailto:` in the OS default app.

---

## `src/shell.ts` (`@kobello-electron/sdk/shell`)

### What it does
The privileged entry point imported only by `kobello-ui` (`import { shell } from '@kobello-electron/sdk/shell'`).

### How it works
- **`shell.apps`**:
  - `list()` → sidebar entries in install order.
  - `inspect(url)` → fetches `<origin>/kobello.json` (or identifies a plain website).
  - `install(url, { name, permissions })` → sends user-approved permissions so Electron Main can re-verify the manifest didn't change, save to `registry.json` + `owner.json`, and pre-cache the PWA (`offlineReady`).
  - `update(appId, changes)` → renames or updates icon.
  - `uninstall(appId, { deleteData })` → removes sidebar entry and optionally wipes disk data + Electron session.
- **`shell.views`**: `show(appId, bounds)`, `hideAll()`, `reload(appId)`, `close(appId)` — controls the native `WebContentsView`s managed by Electron.
- **`shell.onShortcut(cb)`**: Subscribes to `'shell.shortcut'` for `Ctrl/Cmd+1–9`.

> **Security reminder:** Keeping `shell.ts` separate from `index.ts` is for clean API ergonomics and tree-shaking — **not** security. Real enforcement happens in Electron Main, which checks `event.sender` and rejects `shell.*` from any view except `kobello.shell`.
