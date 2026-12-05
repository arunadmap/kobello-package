import type { Bounds, InspectResult, InstalledApp, Permission } from '../protocol';
import { fail } from '../rules';

export interface MockShellState {
  apps: InstalledApp[];
  activeViewId: string | null;
  activeBounds: Bounds | null;
}

export function createShellHandlers(
  initialApps: InstalledApp[] = [],
  inspectMap: Record<string, InspectResult> = {},
) {
  const state: MockShellState = {
    apps: initialApps.map((app) => ({ ...app, permissions: [...app.permissions] })),
    activeViewId: null,
    activeBounds: null,
  };

  function parseUrl(raw: string): URL {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        fail('INVALID_ARGUMENT', 'URL must use http or https.');
      }
      return parsed;
    } catch {
      fail('INVALID_ARGUMENT', `Invalid URL: "${raw}"`);
    }
  }

  return {
    state,

    appsList(): InstalledApp[] {
      return state.apps.map((app) => ({ ...app, permissions: [...app.permissions] }));
    },

    appsInspect({ url }: { url: string }): InspectResult {
      const parsed = parseUrl(url);
      const custom = inspectMap[url] ?? inspectMap[parsed.toString()];
      if (custom) return custom;
      return { kind: 'website', url: parsed.toString(), name: parsed.hostname };
    },

    appsInstall({
      url,
      name,
      permissions,
    }: {
      url: string;
      name?: string;
      permissions: Permission[];
    }): InstalledApp & { offlineReady: boolean } {
      const inspected = this.appsInspect({ url });
      const app: InstalledApp =
        inspected.kind === 'kobello-app'
          ? {
              id: inspected.manifest.id,
              kind: 'kobello-app',
              name: name ?? inspected.manifest.name,
              url: inspected.url,
              iconUrl: inspected.iconUrl,
              permissions: [...permissions],
            }
          : {
              id: `web.${new URL(inspected.url).hostname}`,
              kind: 'website',
              name: name ?? inspected.name ?? new URL(inspected.url).hostname,
              url: inspected.url,
              iconUrl: inspected.iconUrl,
              permissions: [],
            };

      if (state.apps.some((existing) => existing.id === app.id)) {
        fail('ALREADY_EXISTS', `App "${app.id}" is already installed.`);
      }
      state.apps.push(app);
      return { ...app, offlineReady: true };
    },

    appsUpdate({
      appId,
      name,
      iconUrl,
    }: {
      appId: string;
      name?: string;
      iconUrl?: string;
    }): InstalledApp {
      const app = state.apps.find((a) => a.id === appId);
      if (!app) fail('NOT_FOUND', `App not found: "${appId}"`);
      if (name !== undefined) app.name = name;
      if (iconUrl !== undefined) app.iconUrl = iconUrl;
      return { ...app, permissions: [...app.permissions] };
    },

    appsUninstall({ appId }: { appId: string; deleteData: boolean }): void {
      const idx = state.apps.findIndex((a) => a.id === appId);
      if (idx === -1) fail('NOT_FOUND', `App not found: "${appId}"`);
      state.apps.splice(idx, 1);
      if (state.activeViewId === appId) state.activeViewId = null;
    },

    viewsShow({ appId, bounds }: { appId: string; bounds: Bounds }): void {
      if (!state.apps.some((a) => a.id === appId)) fail('NOT_FOUND', `App not found: "${appId}"`);
      state.activeViewId = appId;
      state.activeBounds = { ...bounds };
    },

    viewsHideAll(): void {
      state.activeViewId = null;
    },

    viewsReload({ appId }: { appId: string }): void {
      if (!state.apps.some((a) => a.id === appId)) fail('NOT_FOUND', `App not found: "${appId}"`);
    },

    viewsClose({ appId }: { appId: string }): void {
      if (state.activeViewId === appId) state.activeViewId = null;
    },
  };
}