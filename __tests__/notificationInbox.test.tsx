import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import notifee, {
  EventType,
  type DisplayedNotification,
} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NotificationsScreen } from '../src/screens/NotificationsScreen';
import {
  getUnread,
  handleNotificationEvent,
  syncInbox,
} from '../src/services/notificationInbox';

jest.mock('../src/store/AppContext', () => ({
  useApp: () => ({ settings: { language: 'en' }, notificationMosque: null }),
}));

const first = {
  id: 'jamaat:a:Fajr:1700000000000',
  title: 'Fajr reminder',
  body: 'Fajr soon',
};
const second = {
  id: 'jamaat:a:Asr:1700040000000',
  title: 'Asr reminder',
  body: 'Asr soon',
};
const event = (notification: typeof first, type = EventType.DELIVERED) =>
  handleNotificationEvent({ type, detail: { notification } });

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.mocked(notifee.getDisplayedNotifications).mockResolvedValue([]);
  await syncInbox();
});

test('shows delivered reminders newest first and removes only the tapped item across remounts', async () => {
  let screen!: ReactTestRenderer;
  const mount = async () => {
    await act(async () => {
      screen = create(<NotificationsScreen />);
    });
  };
  const labels = () =>
    screen.root.findAllByType(Text).map(node => node.props.children);
  await mount();
  expect(labels()).toContain('No unread notifications');
  await act(async () => {
    await event(first);
    await event(second);
    await event(first);
  });
  expect(getUnread()?.map(n => n.id)).toEqual([second.id, first.id]);
  expect(labels()).toContain('Asr reminder');
  await act(async () =>
    screen.root
      .findAll(
        node =>
          node.props.accessibilityHint === 'Mark as read' &&
          typeof node.props.onPress === 'function',
      )[0]
      .props.onPress(),
  );
  expect(labels()).not.toContain('Asr reminder');
  expect(labels()).toContain('Fajr reminder');
  expect(notifee.cancelDisplayedNotification).toHaveBeenCalledWith(second.id);
  await act(async () => screen.unmount());
  jest
    .mocked(notifee.getDisplayedNotifications)
    .mockResolvedValue([{ notification: second } as DisplayedNotification]);
  await mount();
  expect(labels()).not.toContain('Asr reminder');
  expect(labels()).toContain('Fajr reminder');
  await act(async () => screen.unmount());
});

test('imports a background delivery and respects notification panel presses even if delivery arrives late', async () => {
  jest
    .mocked(notifee.getDisplayedNotifications)
    .mockResolvedValue([{ notification: first } as DisplayedNotification]);
  await syncInbox();
  expect(getUnread()?.map(n => n.id)).toEqual([first.id]);
  await event(first, EventType.PRESS);
  await event(first);
  await event({ ...second, id: 'other:1' });
  await syncInbox();
  expect(getUnread()).toEqual([]);
});
