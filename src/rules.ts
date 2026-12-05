// Validation checks and quota limits enforced by both the Mock and the Electron host.

import { KobelloError } from './errors';
import type { ErrorCode } from './protocol';

export const LIMITS = {
  pathLength: 1024,
  fileBytes: 50 * 1024 * 1024,          // 50 MB per file
  filesTotalBytes: 1024 * 1024 * 1024,  // 1 GB total files per app
  fileEntries: 10_000,                  // max files + folders per app
  storageKeyLength: 256,
  storageValueBytes: 1024 * 1024,       // 1 MB per storage value
  storageTotalBytes: 10 * 1024 * 1024,  // 10 MB total storage per app
  notificationTitle: 100,
  notificationBody: 500,
  notificationTag: 100,
  notificationsPerMinute: 10,
  urlLength: 4096,
};

// Windows reserves these device names with or without an extension ("con", "nul.txt", "com1.log").
const RESERVED_NAMES = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;
const BAD_CHARACTERS = /[<>"|?*\0]/;

export function fail(code: ErrorCode, message: string): never {
  throw new KobelloError(code, message);
}

/** Validates that `value` is a string within `maxLength` (and non-empty unless `allowEmpty`). */
export function requireString(
  value: unknown,
  name: string,
  maxLength: number,
  allowEmpty = false,
): string {
  if (typeof value !== 'string') fail('INVALID_ARGUMENT', `${name} must be a string.`);
  if (!allowEmpty && value.length === 0) fail('INVALID_ARGUMENT', `${name} can't be empty.`);
  if (value.length > maxLength) {
    fail('INVALID_ARGUMENT', `${name} is longer than ${maxLength} characters.`);
  }
  return value;
}

/** Exact UTF-8 byte length (works in browsers and Node without Buffer). */
export const byteLength = (text: string): number => new TextEncoder().encode(text).byteLength;

/**
 * Validates and normalizes an app-relative "/" path ("" means the app's root files folder).
 * Rejects path traversal, absolute paths, and names Windows cannot safely store.
 */
export function checkPath(path: unknown, allowRoot = false): string {
  const value = requireString(path, 'Path', LIMITS.pathLength, allowRoot);
  const parts = value.split('/').filter(Boolean);
  const unsafe =
    value.startsWith('/') ||
    value.includes('\\') ||
    value.includes(':') ||
    parts.some(
      (part) =>
        part === '.' ||
        part === '..' ||
        RESERVED_NAMES.test(part) ||
        BAD_CHARACTERS.test(part) ||
        part.endsWith('.') ||
        part.endsWith(' '),
    );
  if (unsafe) {
    fail('INVALID_ARGUMENT', `Path must be relative and stay inside the app folder: "${value}"`);
  }
  if (!allowRoot && parts.length === 0) fail('INVALID_ARGUMENT', 'Path is empty.');
  return parts.join('/');
}

/** Allows only safe external link protocols (blocks file://, javascript:, custom OS schemes). */
export function checkLink(url: unknown): string {
  const value = requireString(url, 'URL', LIMITS.urlLength);
  if (!/^(https?:|mailto:)/i.test(value)) {
    fail('INVALID_ARGUMENT', 'Only http, https and mailto links can be opened.');
  }
  return value;
}