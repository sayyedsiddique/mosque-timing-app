import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, {
  EventType,
  type Event,
  type Notification,
} from '@notifee/react-native';
import { AppState, Platform } from 'react-native';

const key = '@jamaat/inbox';
type Reminder = {
  id: string;
  title: string;
  message: string;
  timestamp: number;
};
type Inbox = { unread: Reminder[]; read: string[] };
let snapshot: Reminder[] | undefined;
const listeners = new Set<() => void>();
let pending = Promise.resolve();

export function subscribeInbox(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getUnread = () => snapshot;

// Serialize delivery and press events so a late tray refresh cannot restore a read item.
function update(delivered: Notification[], readId?: string) {
  pending = pending
    .then(async () => {
      const saved = await AsyncStorage.getItem(key);
      const state: Inbox = saved ? JSON.parse(saved) : { unread: [], read: [] };
      const items = new Map(state.unread.map(item => [item.id, item]));
      const read = new Set(state.read);
      if (readId) {
        items.delete(readId);
        read.add(readId);
      }
      for (const { id, title, body } of delivered) {
        if (
          !id?.startsWith('jamaat:') ||
          !title ||
          read.has(id) ||
          items.has(id)
        )
          continue;
        const timestamp = Number(id.split(':').pop()) || Date.now();
        items.set(id, { id, title, message: body ?? '', timestamp });
      }
      const unread = [...items.values()].sort(
        (a, b) => b.timestamp - a.timestamp,
      );
      const next = JSON.stringify({ unread, read: [...read].slice(-500) });
      if (next !== saved) await AsyncStorage.setItem(key, next);
      snapshot = unread;
      listeners.forEach(listener => listener());
    })
    .catch(error => console.warn('[Alerts] Could not update inbox', error));
  return pending;
}

export async function markRead(id: string) {
  if (!id.startsWith('jamaat:')) return;
  await update([], id);
  try {
    await notifee.cancelDisplayedNotification(id);
  } catch (error) {
    console.warn('[Alerts] Could not clear displayed reminder', error);
  }
}

export async function handleNotificationEvent({ type, detail }: Event) {
  const notice = detail.notification;
  if (!notice?.id?.startsWith('jamaat:')) return;
  if (type === EventType.PRESS || type === EventType.ACTION_PRESS) {
    await markRead(notice.id);
  } else if (type === EventType.DELIVERED) {
    await update([notice]);
  }
}

export async function syncInbox() {
  // iOS may deliver local triggers while the JS runtime is suspended.
  try {
    const displayed = await notifee.getDisplayedNotifications();
    await update(
      displayed.map(({ notification, id }) => ({
        ...notification,
        id: notification.id ?? id,
      })),
    );
  } catch {
    await update([]);
  }
}

export function startInbox() {
  const unsubscribe = notifee.onForegroundEvent(handleNotificationEvent);
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'active') void syncInbox();
  });
  void (async () => {
    try {
      if (Platform.OS === 'android') {
        const initial = await notifee.getInitialNotification();
        if (initial?.notification.id) await markRead(initial.notification.id);
      }
    } catch (error) {
      console.warn('[Alerts] Could not read launch notification', error);
    }
    await syncInbox();
  })();
  return () => {
    unsubscribe();
    subscription.remove();
  };
}
