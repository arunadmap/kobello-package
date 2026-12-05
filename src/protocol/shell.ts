import type { Permission } from './common';

/** Shape of /kobello.json served at a Kobello app's root origin. */
export interface AppManifest {
  kobello: number;
  id: string;
  name: string;
  version: string;
  description?: string;
  start_url?: string;
  icon?: string;
  permissions: Permission[];
}

/** An installed sidebar entry (either a Kobello app or a plain website). */
export interface InstalledApp {
  id: string;
  kind: 'kobello-app' | 'website';
  name: string;
  url: string;
  iconUrl?: string;
  /** Always empty for plain websites. */
  permissions: Permission[];
}

export type InspectResult =
  | { kind: 'kobello-app'; url: string; manifest: AppManifest; iconUrl?: string }
  | { kind: 'website'; url: string; name?: string; iconUrl?: string };

/** CSS pixels relative to the Electron window's content area. */
export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Shell-only IPC methods (rejected by the host for any view except kobello.shell). */
export interface ShellMethods {
  'shell.apps.list': { args: void; result: InstalledApp[] };
  'shell.apps.inspect': { args: { url: string }; result: InspectResult };
  'shell.apps.install': {
    args: { url: string; name?: string; permissions: Permission[] };
    result: InstalledApp & { offlineReady: boolean };
  };
  'shell.apps.update': {
    args: { appId: string; name?: string; iconUrl?: string };
    result: InstalledApp;
  };
  'shell.apps.uninstall': { args: { appId: string; deleteData: boolean }; result: void };
  'shell.views.show': { args: { appId: string; bounds: Bounds }; result: void };
  'shell.views.hideAll': { args: void; result: void };
  'shell.views.reload': { args: { appId: string }; result: void };
  'shell.views.close': { args: { appId: string }; result: void };
}