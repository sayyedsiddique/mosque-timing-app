import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, {
  EventType,
  type Event,
  type Notification,
} from '@notifee/react-native';
import { AppState } from 'react-native';
import {
  JAMAAT_ACTION_STOP,
  JAMAAT_ACTION_VIEW_MOSQUE,
  JAMAAT_REMINDER_PREFIX,
  JAMAAT_TEST_PREFIX,
} from '../utils/jamaatSettings';
import { getAndroidAlarmModule } from './jamaatAlarmNative';
import { navigateToMosque } from '../navigation/notificationNavigation';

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

let lastTimingPress: { id: string; at: number } | undefined;
export function openTiming(notice?: { data?: Record<string, unknown> } | null) {
  if (
    notice?.data?.type !== 'MOSQUE_TIMING_UPDATED' ||
    typeof notice.data.placeId !== 'string'
  )
    return false;
  const { placeId, eventId } = notice.data;
  if (typeof eventId === 'string') {
    if (
      lastTimingPress?.id === eventId &&
      Date.now() - lastTimingPress.at < 3000
    )
      return true;
    lastTimingPress = { id: eventId, at: Date.now() };
  }
  navigateToMosque(placeId);
  import('./timingAlerts')
    .then(({ refreshTimings }) => refreshTimings(placeId))
    .catch(() => {});
  return true;
}

export async function handleNotificationEvent({ type, detail }: Event) {
  const notice = detail.notification;
  if (type === EventType.PRESS && openTiming(notice)) return;
  const id = notice?.id;
  if (!id) return;

  const isJamaat = id.startsWith(JAMAAT_REMINDER_PREFIX);
  const isTest = id.startsWith(JAMAAT_TEST_PREFIX);
  if (!isJamaat && !isTest) return;

  const pressActionId = detail.pressAction?.id;
  const mosqueId =
    typeof notice?.data?.mosqueId === 'string' && notice.data.mosqueId
      ? notice.data.mosqueId
      : undefined;

  if (type === EventType.ACTION_PRESS && pressActionId === JAMAAT_ACTION_STOP) {
    const androidAlarm = getAndroidAlarmModule();
    if (androidAlarm) {
      await androidAlarm.stopActiveReminder().catch(() => {});
    }
    try {
      await notifee.cancelDisplayedNotification(id);
    } catch {
      // Ignore if already dismissed
    }
    if (isJamaat) await markRead(id);
    return;
  }

  if (
    type === EventType.PRESS ||
    (type === EventType.ACTION_PRESS &&
      pressActionId === JAMAAT_ACTION_VIEW_MOSQUE)
  ) {
    const androidAlarm = getAndroidAlarmModule();
    if (androidAlarm) {
      await androidAlarm.stopActiveReminder().catch(() => {});
    }
    if (isJamaat) await markRead(id);
    if (mosqueId) navigateToMosque(mosqueId);
    return;
  }

  if (type === EventType.ACTION_PRESS) {
    if (isJamaat) await markRead(id);
  } else if (type === EventType.DELIVERED && isJamaat) {
    await update([notice]);
  }
}

export async function syncInbox() {
  // Import any natively-delivered Android alarm reminders into the inbox.
  const deliveredFromNative: Notification[] = [];
  const androidAlarm = getAndroidAlarmModule();
  if (androidAlarm) {
    try {
      const items = await androidAlarm.getDeliveredReminders();
      for (const item of items) {
        if (!item.id?.startsWith(JAMAAT_REMINDER_PREFIX)) continue;
        deliveredFromNative.push({
          id: item.id,
          title: item.title,
          body: item.body,
          data: item.mosqueId ? { mosqueId: item.mosqueId } : undefined,
        });
      }
    } catch {
      // Ignore native drain errors
    }
  }

  // iOS may deliver local triggers while the JS runtime is suspended.
  try {
    const displayed = await notifee.getDisplayedNotifications();
    await update([
      ...deliveredFromNative,
      ...displayed.map(({ notification, id }) => ({
        ...notification,
        id: notification.id ?? id,
      })),
    ]);
  } catch {
    await update(deliveredFromNative);
  }
}

export function startInbox() {
  const unsubscribe = notifee.onForegroundEvent(handleNotificationEvent);
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'active') void syncInbox();
  });
  void (async () => {
    try {
      const initial = await notifee.getInitialNotification();
      if (!openTiming(initial?.notification) && initial?.notification.id) {
        const id = initial.notification.id;
        if (id.startsWith(JAMAAT_REMINDER_PREFIX)) await markRead(id);
        const mosqueId =
          typeof initial.notification.data?.mosqueId === 'string' &&
          initial.notification.data.mosqueId
            ? initial.notification.data.mosqueId
            : undefined;
        if (mosqueId) navigateToMosque(mosqueId);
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
