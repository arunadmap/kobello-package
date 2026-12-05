/** Events pushed from Electron main -> renderer via 'kobello:event'. */
export interface Events {
  'notification.clicked': { id: string; tag?: string };
  'shell.shortcut': { number: number };
}

export type EventName = keyof Events;