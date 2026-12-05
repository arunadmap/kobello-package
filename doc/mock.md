# Mock Bridge (`src/mock.ts` & `src/mock/*`)

The mock layer lets you develop `kobello-ui` and third-party Kobello apps in a normal browser (Chrome/Edge) and run fast unit tests in Vitest **without launching Electron**, while enforcing the exact same quotas, path rules, permissions, and wire contract as the real Electron host.

---

## `src/mock.ts`

1-line entry point (`export * from './mock/index'`) for `tsup.config.ts` so `dist/mock.js` and `dist/mock.d.ts` match `package.json`'s `"./mock"` export.

---

## `src/mock/index.ts`

### What it does
Exports `installMock(options)` — sets up a frozen fake `Bridge` on `globalThis.__kobello` and returns a `MockHandle` for tests.

### How it works
- **`WeakSet<Bridge>` safety guard**: Tracks bridges created by `installMock()`. If `globalThis.__kobello` already exists and is *not* in `mockBridges` (meaning it's the real Electron preload bridge), `installMock()` throws `INTERNAL` and refuses to overwrite it.
- Wires together the domain handlers (`storage`, `files`, `notifications`, `shell`) and passes them to `createDispatcher()`.
- Wraps `dispatch(method, args)` inside `bridge.invoke()` so `KobelloError`s become `{ ok: false, error: { code, message } }` — exercising the exact same `Response` path in `src/transport.ts` as real Electron IPC.
- Manages an in-memory `listeners` map (`Map<string, Set<callback>>`) for `bridge.on()` and exposes `clickNotification(id, tag?)` and `triggerShortcut(number)` on `MockHandle` to simulate host push events.
- `uninstall()` cleans up `globalThis.__kobello` (only if it still points to this bridge).

---

## `src/mock/dispatch.ts`

### What it does
Routes incoming IPC method names to the matching domain handler after checking permissions.

### How it works
- **`requirePermission(permission)`**: Checks `ctx.appInfo.permissions.includes(permission)` before running `storage.*`, `files.*`, `notifications.*`, or `links.*` — otherwise throws `PERMISSION_DENIED`.
- **`requireShell()`**: Checks `ctx.isShell === true` before running any `shell.*` method — otherwise throws `PERMISSION_DENIED`.
- **`dispatch(method, args)`**: A `switch` statement mapping every method string in `Methods` to its handler, throwing `UNSUPPORTED` for unknown method names.

---

## `src/mock/storage.ts`

### What it does
In-memory implementation of `storage.get`, `set`, `delete`, `keys`, and `clear`.

### How it works
- Stores values as **serialized JSON strings** in a `Map<string, string>`.
- Serializing on `set` and parsing on `get` guarantees deep cloning (mutating an object after `set` never corrupts stored data) and lets us measure exact UTF-8 bytes against `LIMITS.storageValueBytes` (`1 MB`) and `LIMITS.storageTotalBytes` (`10 MB`).

---

## `src/mock/files/helpers.ts`

### What it does
Pure helper types and functions for the in-memory virtual filesystem.

### How it works
- Defines `Entry` (either `{ type: 'file', bytes: Uint8Array, modifiedAt }` or `{ type: 'dir', modifiedAt }`).
- `toBytes` / `toText`: Converts between UTF-8 strings and `Uint8Array` (always cloning `Uint8Array` so caller mutations don't leak).
- `parentOf` / `toFileInfo`: Extracts parent folder path and builds `FileInfo` metadata objects.
- `ensureParents`: Walks path segments to auto-create missing parent folders (failing with `ALREADY_EXISTS` if a file blocks a folder segment).
- `totalFileBytes`: Sums byte lengths of all stored files for the `1 GB` quota check.

---

## `src/mock/files/index.ts`

### What it does
In-memory implementation of `files.read`, `write`, `delete`, `list`, `stat`, `mkdir`, and `rename`.

### How it works
- Runs `checkPath()` on every path argument before touching the `Map<string, Entry>`.
- Enforces `LIMITS.fileBytes` (`50 MB`), `LIMITS.filesTotalBytes` (`1 GB`), and `LIMITS.fileEntries` (`10,000`).
- `write` checks parent directory existence (auto-creating only when `createDirs: true`).
- `delete` refuses to delete non-empty folders (matching the spec).
- `list` returns direct children of `dir` sorted alphabetically by `name`.
- `rename` blocks moving a folder inside itself (`dst.startsWith(src + '/')`) and recursively re-keys all children when renaming a folder.

---

## `src/mock/notifications.ts`

### What it does
In-memory implementation of `notifications.show`.

### How it works
- Validates `title`, `body`, and `tag` against `LIMITS`.
- Implements a **sliding 60-second window rate limiter**: drops timestamps older than `60_000 ms`, then throws `RATE_LIMITED` if `>= 10` notifications were shown in the last minute.
- Records each notification with a generated ID (`mock-notif-1`, `mock-notif-2`, ...) in `history` so tests can assert what was shown.

---

## `src/mock/shell.ts`

### What it does
In-memory implementation of `shell.apps.*` and `shell.views.*`, allowing `kobello-ui` to run in a normal browser.

### How it works
- Maintains `state` (`apps`, `activeViewId`, `activeBounds`).
- `appsInspect` validates `http`/`https` URLs and returns either a pre-configured `InspectResult` from `inspectMap` or a default `{ kind: 'website', ... }`.
- `appsInstall` creates an `InstalledApp`, rejects duplicate IDs with `ALREADY_EXISTS`, and returns `{ ...app, offlineReady: true }`.
- `viewsShow` / `hideAll` / `reload` / `close` update `activeViewId` and `activeBounds`, throwing `NOT_FOUND` for unknown `appId`s.
