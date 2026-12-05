// @kobello-electron/sdk/shell — privileged API for Kobello UI (kobello.shell) only.
// The host rejects these methods with PERMISSION_DENIED from any other page.

import { call, listen } from './transport';
import type { Bounds, InspectResult, InstalledApp, Permission } from './protocol';

export type { AppManifest, Bounds, InspectResult, InstalledApp } from './protocol';

export const shell = {
  apps: {
    /** All sidebar entries in install order. */
    list: (): Promise<InstalledApp[]> => call('shell.apps.list'),

    /** Inspects a URL before installing: detects /kobello.json or treats it as a plain website. */
    inspect: (url: string): Promise<InspectResult> => call('shell.apps.inspect', { url }),

    /**
     * Installs a Kobello app or pins a website.
     * `permissions` are what the user approved during inspect — the host re-fetches /kobello.json
     * and rejects with PERMISSION_DENIED if the manifest changed behind the user's back.
     */
    install: (
      url: string,
      options: { name?: string; permissions: Permission[] },
    ): Promise<InstalledApp & { offlineReady: boolean }> =>
      call('shell.apps.install', {
        url,
        name: options.name,
        permissions: options.permissions,
      }),

    /** Renames an installed app or changes its icon. */
    update: (appId: string, changes: { name?: string; iconUrl?: string }): Promise<InstalledApp> =>
      call('shell.apps.update', { appId, ...changes }),

    /** Uninstalls an app. If `deleteData` is true, wipes ~/kobello/data/<appId> and its session. */
    uninstall: (appId: string, options: { deleteData: boolean }): Promise<void> =>
      call('shell.apps.uninstall', { appId, deleteData: options.deleteData }),
  },

  /** Controls the native WebContentsViews that render installed apps. */
  views: {
    /** Shows the app view at `bounds`, creating it lazily on first use and hiding other views. */
    show: (appId: string, bounds: Bounds): Promise<void> => call('shell.views.show', { appId, bounds }),

    /** Hides all app views (e.g. while a modal dialog is open in the Shell UI). */
    hideAll: (): Promise<void> => call('shell.views.hideAll'),

    reload: (appId: string): Promise<void> => call('shell.views.reload', { appId }),

    /** Destroys the app's WebContentsView (recreated next time `show` is called). */
    close: (appId: string): Promise<void> => call('shell.views.close', { appId }),
  },

  /** Fires when the user presses Ctrl/Cmd+1–9 anywhere in the window. Returns an unsubscribe fn. */
  onShortcut: (callback: (number: number) => void): (() => void) =>
    listen('shell.shortcut', ({ number }) => callback(number)),
};

export default shell;