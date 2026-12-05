import type { FileInfo } from '../../protocol';
import { fail } from '../../rules';

export type Entry =
  | { type: 'file'; bytes: Uint8Array; modifiedAt: string }
  | { type: 'dir'; modifiedAt: string };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const toBytes = (data: string | Uint8Array): Uint8Array =>
  typeof data === 'string' ? encoder.encode(data) : new Uint8Array(data);

export const toText = (bytes: Uint8Array): string => decoder.decode(bytes);

export const parentOf = (path: string): string => {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? '' : path.slice(0, idx);
};

export const toFileInfo = (path: string, entry: Entry): FileInfo => ({
  path,
  name: path.slice(path.lastIndexOf('/') + 1),
  type: entry.type,
  size: entry.type === 'file' ? entry.bytes.byteLength : 0,
  modifiedAt: entry.modifiedAt,
});

/** Creates any missing parent directories for `path` inside `entries`. */
export function ensureParents(entries: Map<string, Entry>, path: string): void {
  const parts = path.split('/');
  parts.pop();
  let current = '';
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    const existing = entries.get(current);
    if (existing?.type === 'file') {
      fail('ALREADY_EXISTS', `A file already exists at "${current}".`);
    }
    if (!existing) {
      entries.set(current, { type: 'dir', modifiedAt: new Date().toISOString() });
    }
  }
}

export function totalFileBytes(entries: Map<string, Entry>): number {
  let total = 0;
  for (const entry of entries.values()) {
    if (entry.type === 'file') total += entry.bytes.byteLength;
  }
  return total;
}