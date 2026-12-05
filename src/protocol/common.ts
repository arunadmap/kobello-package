/** Bumped only when the wire format changes in a breaking way. */
export const PROTOCOL_VERSION = 1;

/** Recursive JSON value type (no functions, Symbols, or undefined). */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Permissions an app can request in its /kobello.json manifest. */
export type Permission = 'storage' | 'files' | 'notifications' | 'links';

/** Machine-readable error codes returned across IPC. */
export type ErrorCode =
  | 'NOT_AVAILABLE'      // page is not running inside Kobello
  | 'PERMISSION_DENIED'  // permission not granted, or caller isn't authorized
  | 'INVALID_ARGUMENT'   // bad path, bad URL, wrong type, too long
  | 'NOT_FOUND'
  | 'ALREADY_EXISTS'
  | 'QUOTA_EXCEEDED'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'      // couldn't reach app URL (e.g. offline)
  | 'UNSUPPORTED'        // protocol version or method not supported by host
  | 'INTERNAL';

/** Wire response envelope — the host never throws across IPC. */
export type Response<T = unknown> =
  | { ok: true; value: T }
  | { ok: false; error: { code: ErrorCode; message: string } };

/** Minimal frozen bridge exposed by Electron's preload script on window.__kobello. */
export interface Bridge {
  v: number;
  invoke(method: string, args?: unknown): Promise<Response>;
  on(event: string, callback: (payload: unknown) => void): () => void;
}

declare global {
  // eslint-disable-next-line no-var
  var __kobello: Bridge | undefined;
}