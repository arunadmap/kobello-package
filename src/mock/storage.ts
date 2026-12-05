import type { JsonValue } from '../protocol';
import { byteLength, fail, LIMITS, requireString } from '../rules';

export function createStorageHandlers(initial: Record<string, JsonValue> = {}) {
  // Store serialized JSON strings so reads always return fresh clones (just like IPC + disk).
  const store = new Map<string, string>();

  for (const [key, value] of Object.entries(initial)) {
    store.set(key, JSON.stringify(value));
  }

  function totalBytes(): number {
    let total = 0;
    for (const [k, v] of store) {
      total += byteLength(k) + byteLength(v);
    }
    return total;
  }

  return {
    get({ key }: { key: string }): JsonValue | undefined {
      const k = requireString(key, 'Storage key', LIMITS.storageKeyLength);
      const raw = store.get(k);
      return raw === undefined ? undefined : (JSON.parse(raw) as JsonValue);
    },

    set({ key, value }: { key: string; value: JsonValue }): void {
      const k = requireString(key, 'Storage key', LIMITS.storageKeyLength);
      const encoded = JSON.stringify(value);
      if (encoded === undefined) {
        fail('INVALID_ARGUMENT', 'Storage value must be valid JSON.');
      }

      const valueSize = byteLength(encoded);
      if (valueSize > LIMITS.storageValueBytes) {
        fail('QUOTA_EXCEEDED', `Storage value exceeds ${LIMITS.storageValueBytes} bytes.`);
      }

      const existing = store.get(k);
      const prevSize = existing === undefined ? 0 : byteLength(k) + byteLength(existing);
      const nextTotal = totalBytes() - prevSize + byteLength(k) + valueSize;
      if (nextTotal > LIMITS.storageTotalBytes) {
        fail('QUOTA_EXCEEDED', `Total storage exceeds ${LIMITS.storageTotalBytes} bytes.`);
      }

      store.set(k, encoded);
    },

    delete({ key }: { key: string }): void {
      const k = requireString(key, 'Storage key', LIMITS.storageKeyLength);
      store.delete(k);
    },

    keys(): string[] {
      return Array.from(store.keys());
    },

    clear(): void {
      store.clear();
    },
  };
}