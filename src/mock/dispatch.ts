import { PROTOCOL_VERSION, type AppInfo, type Permission } from '../protocol';
import { checkLink, fail } from '../rules';
import type { createFileHandlers } from './files';
import type { createNotificationHandlers } from './notifications';
import type { createShellHandlers } from './shell';
import type { createStorageHandlers } from './storage';

export interface DispatchContext {
  appInfo: AppInfo;
  isShell: boolean;
  storage: ReturnType<typeof createStorageHandlers>;
  files: ReturnType<typeof createFileHandlers>;
  notifications: ReturnType<typeof createNotificationHandlers>;
  shell: ReturnType<typeof createShellHandlers>;
  openedLinks: string[];
}

export function createDispatcher(ctx: DispatchContext) {
  function requirePermission(permission: Permission): void {
    if (!ctx.appInfo.permissions.includes(permission)) {
      fail('PERMISSION_DENIED', `App "${ctx.appInfo.id}" does not have the "${permission}" permission.`);
    }
  }

  function requireShell(): void {
    if (!ctx.isShell) {
      fail('PERMISSION_DENIED', 'Shell methods are only allowed in the Kobello Shell UI.');
    }
  }

  return function dispatch(method: string, args: any): unknown {
    switch (method) {
      case 'host.info':
        return { version: '0.0.0-mock', platform: 'mock', protocol: PROTOCOL_VERSION };
      case 'app.info':
        return { ...ctx.appInfo, permissions: [...ctx.appInfo.permissions] };

      case 'storage.get': requirePermission('storage'); return ctx.storage.get(args);
      case 'storage.set': requirePermission('storage'); return ctx.storage.set(args);
      case 'storage.delete': requirePermission('storage'); return ctx.storage.delete(args);
      case 'storage.keys': requirePermission('storage'); return ctx.storage.keys();
      case 'storage.clear': requirePermission('storage'); return ctx.storage.clear();

      case 'files.read': requirePermission('files'); return ctx.files.read(args);
      case 'files.write': requirePermission('files'); return ctx.files.write(args);
      case 'files.delete': requirePermission('files'); return ctx.files.delete(args);
      case 'files.list': requirePermission('files'); return ctx.files.list(args);
      case 'files.stat': requirePermission('files'); return ctx.files.stat(args);
      case 'files.mkdir': requirePermission('files'); return ctx.files.mkdir(args);
      case 'files.rename': requirePermission('files'); return ctx.files.rename(args);

      case 'notifications.show':
        requirePermission('notifications');
        return ctx.notifications.show(args);

      case 'links.open':
        requirePermission('links');
        ctx.openedLinks.push(checkLink(args?.url));
        return undefined;

      case 'shell.apps.list': requireShell(); return ctx.shell.appsList();
      case 'shell.apps.inspect': requireShell(); return ctx.shell.appsInspect(args);
      case 'shell.apps.install': requireShell(); return ctx.shell.appsInstall(args);
      case 'shell.apps.update': requireShell(); return ctx.shell.appsUpdate(args);
      case 'shell.apps.uninstall': requireShell(); return ctx.shell.appsUninstall(args);
      case 'shell.views.show': requireShell(); return ctx.shell.viewsShow(args);
      case 'shell.views.hideAll': requireShell(); return ctx.shell.viewsHideAll();
      case 'shell.views.reload': requireShell(); return ctx.shell.viewsReload(args);
      case 'shell.views.close': requireShell(); return ctx.shell.viewsClose(args);

      default:
        fail('UNSUPPORTED', `Unknown method: "${method}"`);
    }
  };
}