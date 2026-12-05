import type { FileInfo } from '../../protocol';
import { checkPath, fail, LIMITS } from '../../rules';
import {
  ensureParents,
  parentOf,
  toBytes,
  toFileInfo,
  totalFileBytes,
  toText,
  type Entry,
} from './helpers';

export function createFileHandlers(initial: Record<string, string | Uint8Array> = {}) {
  const entries = new Map<string, Entry>();

  for (const [rawPath, data] of Object.entries(initial)) {
    const p = checkPath(rawPath);
    ensureParents(entries, p);
    entries.set(p, { type: 'file', bytes: toBytes(data), modifiedAt: new Date().toISOString() });
  }

  return {
    read({ path, encoding }: { path: string; encoding: 'utf8' | 'binary' }): string | Uint8Array {
      const p = checkPath(path);
      const entry = entries.get(p);
      if (!entry || entry.type !== 'file') fail('NOT_FOUND', `File not found: "${p}"`);
      return encoding === 'binary' ? new Uint8Array(entry.bytes) : toText(entry.bytes);
    },

    write({ path, data, createDirs }: { path: string; data: string | Uint8Array; createDirs: boolean }): FileInfo {
      const p = checkPath(path);
      const bytes = toBytes(data);
      if (bytes.byteLength > LIMITS.fileBytes) fail('QUOTA_EXCEEDED', `File exceeds ${LIMITS.fileBytes} bytes.`);

      const existing = entries.get(p);
      if (existing?.type === 'dir') fail('ALREADY_EXISTS', `A folder already exists at "${p}".`);

      const parent = parentOf(p);
      if (parent) {
        const parentEntry = entries.get(parent);
        if (!parentEntry) {
          if (!createDirs) fail('NOT_FOUND', `Parent folder does not exist: "${parent}"`);
          ensureParents(entries, p);
        } else if (parentEntry.type !== 'dir') {
          fail('INVALID_ARGUMENT', `"${parent}" is not a folder.`);
        }
      }

      const prevBytes = existing?.type === 'file' ? existing.bytes.byteLength : 0;
      if (totalFileBytes(entries) - prevBytes + bytes.byteLength > LIMITS.filesTotalBytes) {
        fail('QUOTA_EXCEEDED', `Total files size exceeds ${LIMITS.filesTotalBytes} bytes.`);
      }
      if (!existing && entries.size >= LIMITS.fileEntries) {
        fail('QUOTA_EXCEEDED', `Maximum of ${LIMITS.fileEntries} files and folders reached.`);
      }

      const entry: Entry = { type: 'file', bytes, modifiedAt: new Date().toISOString() };
      entries.set(p, entry);
      return toFileInfo(p, entry);
    },

    delete({ path }: { path: string }): void {
      const p = checkPath(path);
      const entry = entries.get(p);
      if (!entry) fail('NOT_FOUND', `Not found: "${p}"`);
      if (entry.type === 'dir') {
        const prefix = `${p}/`;
        for (const key of entries.keys()) {
          if (key.startsWith(prefix)) fail('INVALID_ARGUMENT', `Folder is not empty: "${p}"`);
        }
      }
      entries.delete(p);
    },

    list({ dir }: { dir: string }): FileInfo[] {
      const base = checkPath(dir, true);
      if (base && entries.get(base)?.type !== 'dir') fail('NOT_FOUND', `Folder not found: "${base}"`);
      const result: FileInfo[] = [];
      for (const [key, entry] of entries) {
        if (parentOf(key) === base) result.push(toFileInfo(key, entry));
      }
      return result.sort((a, b) => a.name.localeCompare(b.name));
    },

    stat({ path }: { path: string }): FileInfo | null {
      const p = checkPath(path);
      const entry = entries.get(p);
      return entry ? toFileInfo(p, entry) : null;
    },

    mkdir({ path }: { path: string }): void {
      const p = checkPath(path);
      if (entries.has(p)) fail('ALREADY_EXISTS', `Already exists: "${p}"`);
      ensureParents(entries, p);
      if (entries.size >= LIMITS.fileEntries) {
        fail('QUOTA_EXCEEDED', `Maximum of ${LIMITS.fileEntries} files and folders reached.`);
      }
      entries.set(p, { type: 'dir', modifiedAt: new Date().toISOString() });
    },

    rename({ from, to }: { from: string; to: string }): void {
      const src = checkPath(from);
      const dst = checkPath(to);
      const entry = entries.get(src);
      if (!entry) fail('NOT_FOUND', `Not found: "${src}"`);
      if (entries.has(dst)) fail('ALREADY_EXISTS', `Already exists: "${dst}"`);
      if (dst.startsWith(`${src}/`)) fail('INVALID_ARGUMENT', `Cannot move "${src}" inside itself.`);
      const dstParent = parentOf(dst);
      if (dstParent && entries.get(dstParent)?.type !== 'dir') {
        fail('NOT_FOUND', `Parent folder does not exist: "${dstParent}"`);
      }

      entries.delete(src);
      entries.set(dst, entry);
      if (entry.type === 'dir') {
        const prefix = `${src}/`;
        for (const [k, child] of Array.from(entries.entries()).filter(([k]) => k.startsWith(prefix))) {
          entries.delete(k);
          entries.set(`${dst}/${k.slice(prefix.length)}`, child);
        }
      }
    },
  };
}