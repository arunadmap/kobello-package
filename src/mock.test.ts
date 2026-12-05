import { afterEach, describe, expect, it, vi } from 'vitest';
import { isKobelloError, kobello, type KobelloError } from './index';
import { installMock, type MockHandle } from './mock';
import { shell } from './shell';

let mock: MockHandle | undefined;

afterEach(() => {
  mock?.uninstall();
  mock = undefined;
});

async function expectErrorCode(promise: Promise<unknown>, code: string) {
  try {
    await promise;
    expect.unreachable(`Expected KobelloError(${code}) but promise resolved`);
  } catch (err) {
    expect(isKobelloError(err)).toBe(true);
    expect((err as KobelloError).code).toBe(code);
  }
}

describe('Mock SDK behavior & security rules', () => {
  it('enforces permissions for app APIs and shell APIs', async () => {
    mock = installMock({ app: { permissions: [] }, isShell: false });
    await expectErrorCode(kobello.storage.get('k'), 'PERMISSION_DENIED');
    await expectErrorCode(kobello.files.list(), 'PERMISSION_DENIED');
    await expectErrorCode(kobello.notifications.show({ title: 'Hi' }), 'PERMISSION_DENIED');
    await expectErrorCode(kobello.links.open('https://example.com'), 'PERMISSION_DENIED');
    await expectErrorCode(shell.apps.list(), 'PERMISSION_DENIED');
  });

  it('stores and deep-clones JSON values in storage', async () => {
    mock = installMock();
    const obj = { count: 1 };
    await kobello.storage.set('state', obj);
    obj.count = 999; // Mutating original object must not affect stored copy

    expect(await kobello.storage.get('state')).toEqual({ count: 1 });
    expect(await kobello.storage.keys()).toEqual(['state']);

    await kobello.storage.delete('state');
    expect(await kobello.storage.get('state')).toBeUndefined();
  });

  it('reads/writes text & binary files and blocks unsafe paths', async () => {
    mock = installMock();
    await kobello.files.write('notes/today.md', 'hello', { createDirs: true });
    expect(await kobello.files.read('notes/today.md')).toBe('hello');

    const bytes = new Uint8Array([1, 2, 3]);
    await kobello.files.write('bin/data.bin', bytes, { createDirs: true });
    expect(await kobello.files.read('bin/data.bin', { encoding: 'binary' })).toEqual(bytes);

    // Security checks: traversal, Windows reserved names, backslashes, trailing dots
    await expectErrorCode(kobello.files.read('../secret.txt'), 'INVALID_ARGUMENT');
    await expectErrorCode(kobello.files.write('con.txt', 'x'), 'INVALID_ARGUMENT');
    await expectErrorCode(kobello.files.write('a\\b.txt', 'x'), 'INVALID_ARGUMENT');
    await expectErrorCode(kobello.files.write('bad.', 'x'), 'INVALID_ARGUMENT');
  });

  it('rate-limits notifications (10/min) and delivers click events', async () => {
    mock = installMock();
    const onClick = vi.fn();
    const stop = kobello.notifications.onClick(onClick);

    const firstId = await kobello.notifications.show({ title: 'Reminder', tag: 'alarm' });
    mock.clickNotification(firstId, 'alarm');
    expect(onClick).toHaveBeenCalledWith(firstId, 'alarm');
    stop();

    for (let i = 0; i < 9; i++) {
      await kobello.notifications.show({ title: `Note ${i}` });
    }
    // 11th notification within 1 minute must fail with RATE_LIMITED
    await expectErrorCode(kobello.notifications.show({ title: 'Too many' }), 'RATE_LIMITED');
  });

  it('allows safe external links and blocks dangerous protocols', async () => {
    mock = installMock();
    await kobello.links.open('https://example.com');
    await kobello.links.open('mailto:hi@example.com');
    expect(mock.openedLinks).toEqual(['https://example.com', 'mailto:hi@example.com']);

    await expectErrorCode(kobello.links.open('file:///C:/Windows/cmd.exe'), 'INVALID_ARGUMENT');
    await expectErrorCode(kobello.links.open('javascript:alert(1)'), 'INVALID_ARGUMENT');
  });

  it('supports shell app install, view show, and shortcuts when isShell is true', async () => {
    mock = installMock({ isShell: true });
    const installed = await shell.apps.install('https://example.com', { permissions: [] });
    expect(installed.offlineReady).toBe(true);

    await shell.views.show(installed.id, { x: 240, y: 0, width: 800, height: 600 });
    expect(mock.shell.activeViewId).toBe(installed.id);

    const onShortcut = vi.fn();
    shell.onShortcut(onShortcut);
    mock.triggerShortcut(2);
    expect(onShortcut).toHaveBeenCalledWith(2);
  });
});