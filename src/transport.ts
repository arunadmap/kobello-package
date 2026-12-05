// Sends SDK calls to the Electron host through window.__kobello (injected by preload).

import { KobelloError } from './errors';
import { PROTOCOL_VERSION } from './protocol';
import type { Bridge, EventName, Events, Method, Methods, Response } from './protocol';

/** Returns the preload bridge, or undefined when running outside Kobello. */
export const getBridge = (): Bridge | undefined => globalThis.__kobello;

function requireBridge(): Bridge {
  const bridge = getBridge();
  if (!bridge) {
    throw new KobelloError('NOT_AVAILABLE', 'Not running inside the Kobello desktop app.');
  }
  if (bridge.v !== PROTOCOL_VERSION) {
    throw new KobelloError(
      'UNSUPPORTED',
      `This Kobello speaks protocol ${String(bridge.v)}, but this SDK needs protocol ${PROTOCOL_VERSION}. ` +
        'Update Kobello, or use a matching version of @kobello-electron/sdk.',
    );
  }
  return bridge;
}

/** Runtime check that the host returned { ok: true, value } or { ok: false, error }. */
function isResponse(value: unknown): value is Response {
  if (typeof value !== 'object' || value === null) return false;
  const response = value as { ok?: unknown; error?: { code?: unknown; message?: unknown } };
  if (response.ok === true) return true;
  return (
    response.ok === false &&
    typeof response.error?.code === 'string' &&
    typeof response.error.message === 'string'
  );
}

/** Calls a host IPC method and returns its unwrapped result, or throws a KobelloError. */
export async function call<M extends Method>(
  method: M,
  ...args: Methods[M]['args'] extends void ? [] : [Methods[M]['args']]
): Promise<Methods[M]['result']> {
  const bridge = requireBridge();
  let response: unknown;
  try {
    response = await bridge.invoke(method, args[0]);
  } catch (error) {
    throw new KobelloError(
      'INTERNAL',
      `Kobello couldn't answer "${method}": ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (!isResponse(response)) {
    throw new KobelloError('INTERNAL', `Kobello sent an unexpected answer to "${method}".`);
  }
  if (!response.ok) {
    throw new KobelloError(response.error.code, response.error.message);
  }
  return response.value as Methods[M]['result'];
}

/**
 * Subscribes to a host push event and returns an unsubscribe function.
 * Outside Kobello it safely does nothing (returns a no-op) so React effects don't crash.
 */
export function listen<E extends EventName>(
  event: E,
  callback: (payload: Events[E]) => void,
): () => void {
  if (!getBridge()) return () => {};
  return requireBridge().on(event, (payload) => callback(payload as Events[E]));
}