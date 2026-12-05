import type { JsonValue, Permission } from './common';

export interface HostInfo {
  version: string;
  platform: string;
  protocol: number;
}

export interface AppInfo {
  id: string;
  name: string;
  version: string;
  permissions: Permission[];
}

export interface FileInfo {
  /** Relative path inside ~/kobello/data/<appId>/files/ using "/" separators. */
  path: string;
  name: string;
  type: 'file' | 'dir';
  size: number;
  /** ISO 8601 timestamp. */
  modifiedAt: string;
}

export interface NotificationOptions {
  title: string;
  body?: string;
  silent?: boolean;
  /** Optional app-defined label passed back to onClick. */
  tag?: string;
}

/** IPC methods available to Kobello apps (subject to approved permissions). */
export interface AppMethods {
  'host.info': { args: void; result: HostInfo };
  'app.info': { args: void; result: AppInfo };

  'storage.get': { args: { key: string }; result: JsonValue | undefined };
  'storage.set': { args: { key: string; value: JsonValue }; result: void };
  'storage.delete': { args: { key: string }; result: void };
  'storage.keys': { args: void; result: string[] };
  'storage.clear': { args: void; result: void };

  'files.read': { args: { path: string; encoding: 'utf8' | 'binary' }; result: string | Uint8Array };
  'files.write': { args: { path: string; data: string | Uint8Array; createDirs: boolean }; result: FileInfo };
  'files.delete': { args: { path: string }; result: void };
  'files.list': { args: { dir: string }; result: FileInfo[] };
  'files.stat': { args: { path: string }; result: FileInfo | null };
  'files.mkdir': { args: { path: string }; result: void };
  'files.rename': { args: { from: string; to: string }; result: void };

  'notifications.show': { args: NotificationOptions; result: string };
  'links.open': { args: { url: string }; result: void };
}