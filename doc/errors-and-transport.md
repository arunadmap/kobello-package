# Errors & Transport (`src/errors.ts` & `src/transport.ts`)

These two files form the runtime engine underneath every SDK method.

---

## `src/errors.ts`

### What it does
Defines `KobelloError` and the `isKobelloError` type guard.

### How it works
- **`KobelloError extends Error`**: Adds a strongly typed `readonly code: ErrorCode` property and sets `this.name = 'KobelloError'`. This lets callers branch on reliable error codes (`err.code === 'QUOTA_EXCEEDED'`) instead of brittle string matching on error messages.
- **`isKobelloError(error): error is KobelloError`**: A TypeScript type guard for `catch (err)` blocks (where `err` is `unknown`), safely narrowing `err` to `KobelloError`.

---

## `src/transport.ts`

### What it does
Translates typed SDK calls into `window.__kobello.invoke(...)` calls and event subscriptions into `window.__kobello.on(...)`.

### How it works step-by-step
1. **`getBridge()`**: Reads `globalThis.__kobello` (uses `globalThis` instead of `window` so it works identically in browsers and Node/Vitest tests).
2. **`requireBridge()`**:
   - Throws `KobelloError('NOT_AVAILABLE', ...)` if `globalThis.__kobello` is missing (app opened in a regular browser).
   - Throws `KobelloError('UNSUPPORTED', ...)` if `bridge.v !== PROTOCOL_VERSION`.
3. **`isResponse(value)`**:
   - Runtime type guard verifying that the host returned `{ ok: true, value }` or `{ ok: false, error: { code, message } }`. Protects against crashed/malformed bridges.
4. **`call(method, ...args)`**:
   - Uses conditional tuple rest parameters (`Methods[M]['args'] extends void ? [] : [Methods[M]['args']]`) so zero-arg methods take 1 argument (`call('host.info')`) while methods with args require the exact payload (`call('storage.get', { key })`).
   - Wraps `await bridge.invoke(method, args[0])` in `try/catch` (unexpected bridge rejection → `KobelloError('INTERNAL', ...)`).
   - Validates `isResponse(response)` (unexpected shape → `KobelloError('INTERNAL', ...)`).
   - If `response.ok === false`, throws `new KobelloError(response.error.code, response.error.message)`.
   - If `response.ok === true`, returns `response.value` typed as `Methods[M]['result']`.
5. **`listen(event, callback)`**:
   - If outside Kobello (`!getBridge()`), returns a no-op `() => {}` instead of throwing. That allows React `useEffect(() => kobello.notifications.onClick(...), [])` hooks to mount safely in a normal browser.
   - Inside Kobello, subscribes via `requireBridge().on(event, ...)` and returns the unsubscribe function.
