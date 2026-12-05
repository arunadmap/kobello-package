// @kobello-electron/sdk/mock — in-memory bridge for tests and browser development.

import { isKobelloError } from '../errors';
import {
  PROTOCOL_VERSION,
  type AppInfo,
  type Bridge,
  type EventName,
  type Events,
  type InspectResult,
  type InstalledApp,
  type JsonValue,
  type NotificationOptions,
  type Response,
} from '../protocol';
import { fail } from '../rules';
import { createDispatcher } from './dispatch';
import { createFileHandlers } from './files';
import { createNotificationHandlers } from './notifications';
import { createShellHandlers, type MockShellState } from './shell';
import { createStorageHandlers } from './storage';

const mockBridges = new WeakSet<Bridge>();

export interface MockOptions {
  app?: Partial<AppInfo>;
  isShell?: boolean;
  storage?: Record<string, JsonValue>;
  files?: Record<string, string | Uint8Array>;
  apps?: InstalledApp[];
  inspect?: Record<string, InspectResult>;
}

export interface MockHandle {
  uninstall(): void;
  clickNotification(id: string, tag?: string): void;
  triggerShortcut(number: number): void;
  readonly notifications: Array<NotificationOptions & { id: string }>;
  readonly openedLinks: string[];
  readonly shell: MockShellState;
}

export function installMock(options: MockOptions = {}): MockHandle {
  if (globalThis.__kobello && !mockBridges.has(globalThis.__kobello)) {
    fail('INTERNAL', 'Refusing to replace a real Kobello host bridge with a mock.');
  }

  const appInfo: AppInfo = {
    id: options.app?.id ?? 'com.example.mock',
    name: options.app?.name ?? 'Mock App',
    version: options.app?.version ?? '0.1.0',
    permissions: options.app?.permissions ?? ['storage', 'files', 'notifications', 'links'],
  };

  const notifications = createNotificationHandlers();
  const shell = createShellHandlers(options.apps, options.inspect);
  const openedLinks: string[] = [];

  const dispatch = createDispatcher({
    appInfo,
    isShell: options.isShell ?? false,
    storage: createStorageHandlers(options.storage),
    files: createFileHandlers(options.files),
    notifications,
    shell,
    openedLinks,
  });

  const listeners = new Map<string, Set<(payload: unknown) => void>>();
  const emit = <E extends EventName>(event: E, payload: Events[E]): void => {
    for (const cb of listeners.get(event) ?? []) cb(payload);
  };

  const bridge: Bridge = Object.freeze({
    v: PROTOCOL_VERSION,
    async invoke(method: string, args?: unknown): Promise<Response> {
      try {
        return { ok: true, value: dispatch(method, args) };
      } catch (error) {
        if (isKobelloError(error)) {
          return { ok: false, error: { code: error.code, message: error.message } };
        }
        return {
          ok: false,
          error: { code: 'INTERNAL', message: error instanceof Error ? error.message : String(error) },
        };
      }
    },
    on(event: string, callback: (payload: unknown) => void): () => void {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(callback);
      return () => set?.delete(callback);
    },
  });

  mockBridges.add(bridge);
  globalThis.__kobello = bridge;

  return {
    uninstall: () => { if (globalThis.__kobello === bridge) globalThis.__kobello = undefined; },
    clickNotification: (id, tag) => emit('notification.clicked', { id, tag }),
    triggerShortcut: (number) => emit('shell.shortcut', { number }),
    notifications: notifications.history,
    openedLinks,
    shell: shell.state,
  };
}