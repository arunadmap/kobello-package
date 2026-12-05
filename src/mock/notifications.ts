import type { NotificationOptions } from '../protocol';
import { fail, LIMITS, requireString } from '../rules';

export function createNotificationHandlers() {
  const history: Array<NotificationOptions & { id: string }> = [];
  let timestamps: number[] = [];
  let nextId = 1;

  return {
    history,

    show(options: NotificationOptions): string {
      const title = requireString(options?.title, 'Notification title', LIMITS.notificationTitle);
      if (options?.body !== undefined) {
        requireString(options.body, 'Notification body', LIMITS.notificationBody, true);
      }
      if (options?.tag !== undefined) {
        requireString(options.tag, 'Notification tag', LIMITS.notificationTag, true);
      }

      // Sliding 60-second window rate limit
      const now = Date.now();
      timestamps = timestamps.filter((t) => now - t < 60_000);
      if (timestamps.length >= LIMITS.notificationsPerMinute) {
        fail('RATE_LIMITED', `Exceeded ${LIMITS.notificationsPerMinute} notifications per minute.`);
      }
      timestamps.push(now);

      const id = `mock-notif-${nextId++}`;
      history.push({ ...options, title, id });
      return id;
    },
  };
}