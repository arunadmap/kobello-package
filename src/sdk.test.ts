import { afterEach, describe, expect, it } from 'vitest';
import { isKobelloError, kobello, KobelloError, SDK_VERSION } from './index';
import { installMock } from './mock';
import { PROTOCOL_VERSION, type Bridge } from './protocol';

afterEach(() => {
  globalThis.__kobello = undefined;
});

async function expectErrorCode(promise: Promise<unknown>, code: string) {
  try {
    await promise;
    expect.unreachable(`Expected KobelloError(${code}) but promise resolved`);
  } catch (err) {
    expect(isKobelloError(err)).toBe(true);
    expect((err as KobelloError).code).toBe(code);
  }
}

describe('SDK transport & safety checks', () => {
  it('behaves safely outside Kobello', async () => {
    expect(kobello.version).toBe(SDK_VERSION);
    expect(kobello.isAvailable()).toBe(false);

    // Method calls reject with NOT_AVAILABLE
    await expectErrorCode(kobello.host(), 'NOT_AVAILABLE');

    // Event listeners safely return a no-op unsubscribe function
    const stop = kobello.notifications.onClick(() => {});
    expect(() => stop()).not.toThrow();
  });

  it('rejects with UNSUPPORTED when protocol versions mismatch', async () => {
    globalThis.__kobello = {
      v: PROTOCOL_VERSION + 99,
      invoke: async () => ({ ok: true, value: null }),
      on: () => () => {},
    };
    await expectErrorCode(kobello.host(), 'UNSUPPORTED');
  });

  it('turns malformed or throwing bridges into INTERNAL errors', async () => {
    globalThis.__kobello = {
      v: PROTOCOL_VERSION,
      invoke: async () => null as never,
      on: () => () => {},
    };
    await expectErrorCode(kobello.host(), 'INTERNAL');

    globalThis.__kobello = {
      v: PROTOCOL_VERSION,
      invoke: async () => { throw new Error('IPC crashed'); },
      on: () => () => {},
    };
    await expectErrorCode(kobello.host(), 'INTERNAL');
  });

  it('refuses to replace a real host bridge with installMock()', () => {
    const fakeRealBridge: Bridge = {
      v: PROTOCOL_VERSION,
      invoke: async () => ({ ok: true, value: null }),
      on: () => () => {},
    };
    globalThis.__kobello = fakeRealBridge;

    expect(() => installMock()).toThrowError(KobelloError);
  });
});