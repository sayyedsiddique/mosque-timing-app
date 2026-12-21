import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { NextJamaatCard } from '../src/components/home/NextJamaatCard';
import { useSmartUpcomingJamaat } from '../src/hooks/useSmartUpcomingJamaat';
import { ThemeContext } from '../src/theme';
import type { Mosque, PrayerTiming } from '../src/types';
import {
  formatMosqueDistance,
  selectSmartUpcomingJamaat,
  type PrayerPeriodMap,
} from '../src/utils/smartUpcomingJamaat';

const TZ = 'Asia/Kolkata';
const ist = (isoLocal: string) => new Date(`${isoLocal}+05:30`);

function makeMosque(
  id: string,
  name: string,
  distanceKm: number,
  prayerTimings: PrayerTiming[],
  overrides: Partial<Mosque> = {},
): Mosque {
  return {
    mosqueId: `m-${id}`,
    placeId: `p-${id}`,
    name,
    address: 'Test Road',
    latitude: 19.076,
    longitude: 72.8777,
    distanceKm,
    isVerified: true,
    timingAvailable: prayerTimings.length > 0,
    prayerTimings,
    timezone: TZ,
    ...overrides,
  };
}

const samplePeriods: PrayerPeriodMap = {
  date: '2026-12-22',
  timezone: TZ,
  fajr: '05:30',
  sunrise: '06:55',
  zawal: '12:25',
  dhuhr: '12:26',
  asr: '15:50',
  maghrib: '18:05',
  isha: '19:20',
};

const exampleMosques: Mosque[] = [
  makeMosque('a', 'Mosque A', 0.2, [
    { prayer: 'Fajr', azaan: '05:45', jamaat: '06:00' },
    { prayer: 'Dhuhr', azaan: '13:00', jamaat: '13:15' },
    { prayer: 'Asr', azaan: '16:15', jamaat: '16:30' },
    { prayer: 'Maghrib', azaan: '18:05', jamaat: '18:10' },
    { prayer: 'Isha', azaan: '19:30', jamaat: '20:00' },
  ]),
  makeMosque('b', 'Mosque B', 0.4, [
    { prayer: 'Fajr', azaan: '05:45', jamaat: '06:05' },
    { prayer: 'Dhuhr', azaan: '13:15', jamaat: '13:30' },
    // Intentionally earlier Asr than Mosque A to verify distance wins within same prayer.
    { prayer: 'Asr', azaan: '16:00', jamaat: '16:15' },
    { prayer: 'Maghrib', azaan: '18:05', jamaat: '18:12' },
    { prayer: 'Isha', azaan: '19:30', jamaat: '20:15' },
  ]),
  makeMosque('c', 'Mosque C', 0.6, [
    { prayer: 'Fajr', azaan: '05:50', jamaat: '06:10' },
    { prayer: 'Dhuhr', azaan: '13:30', jamaat: '13:45' },
    { prayer: 'Asr', azaan: '16:20', jamaat: '16:40' },
    { prayer: 'Maghrib', azaan: '18:05', jamaat: '18:10' },
    { prayer: 'Isha', azaan: '19:45', jamaat: '20:30' },
  ]),
  makeMosque('d', 'Mosque D', 0.8, [
    { prayer: 'Fajr', azaan: '05:55', jamaat: '06:15' },
    { prayer: 'Dhuhr', azaan: '13:45', jamaat: '14:00' },
    { prayer: 'Asr', azaan: '16:10', jamaat: '16:20' },
    { prayer: 'Maghrib', azaan: '18:05', jamaat: '18:15' },
    { prayer: 'Isha', azaan: '19:30', jamaat: '20:00' },
  ]),
];

describe('selectSmartUpcomingJamaat', () => {
  test('follows the exact Dhuhr -> Asr fallback scenario by distance', () => {
    const at100 = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-22T13:00:00'),
      samplePeriods,
    );
    expect(at100?.mosque.name).toBe('Mosque A');
    expect(at100?.prayer).toBe('Dhuhr');
    expect(at100?.time).toBe('01:15 PM');

    // Exact Jamaat time counts as started, not upcoming.
    const at115 = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-22T13:15:00'),
      samplePeriods,
    );
    expect(at115?.mosque.name).toBe('Mosque B');
    expect(at115?.prayer).toBe('Dhuhr');

    const at120 = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-22T13:20:00'),
      samplePeriods,
    );
    expect(at120?.mosque.name).toBe('Mosque B');
    expect(at120?.prayer).toBe('Dhuhr');
    expect(at120?.time).toBe('01:30 PM');

    const at135 = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-22T13:35:00'),
      samplePeriods,
    );
    expect(at135?.mosque.name).toBe('Mosque C');
    expect(at135?.prayer).toBe('Dhuhr');
    expect(at135?.time).toBe('01:45 PM');

    const at150 = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-22T13:50:00'),
      samplePeriods,
    );
    expect(at150?.mosque.name).toBe('Mosque D');
    expect(at150?.prayer).toBe('Dhuhr');
    expect(at150?.time).toBe('02:00 PM');

    // All Dhuhr Jamaats passed -> switches to Asr starting from nearest mosque (Mosque A),
    // even though Mosque B's Asr (4:15 PM) is earlier than Mosque A's Asr (4:30 PM).
    const at201 = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-22T14:01:00'),
      samplePeriods,
    );
    expect(at201?.mosque.name).toBe('Mosque A');
    expect(at201?.prayer).toBe('Asr');
    expect(at201?.time).toBe('04:30 PM');
  });

  test('sorts unsorted input without mutating the original array', () => {
    const unsorted = [
      exampleMosques[3],
      exampleMosques[1],
      exampleMosques[0],
      exampleMosques[2],
    ];
    const snapshot = unsorted.map(m => m.placeId);

    const selected = selectSmartUpcomingJamaat(
      unsorted,
      ist('2026-12-22T13:00:00'),
      samplePeriods,
    );
    expect(selected?.mosque.placeId).toBe('p-a');
    expect(unsorted.map(m => m.placeId)).toEqual(snapshot);
  });

  test('prefers nearest mosque when multiple mosques share the exact same Jamaat time', () => {
    const sameTimeMosques = [
      makeMosque('far', 'Far Mosque', 0.9, [
        { prayer: 'Dhuhr', azaan: '13:00', jamaat: '13:30' },
      ]),
      makeMosque('near', 'Near Mosque', 0.3, [
        { prayer: 'Dhuhr', azaan: '13:00', jamaat: '13:30' },
      ]),
    ];

    const selected = selectSmartUpcomingJamaat(
      sameTimeMosques,
      ist('2026-12-22T13:00:00'),
      samplePeriods,
    );
    expect(selected?.mosque.name).toBe('Near Mosque');
  });

  test('ignores expired prayer periods and misconfigured future Jamaat times', () => {
    const mosquesWithBadDhuhr = [
      makeMosque('bad', 'Bad Config Masjid', 0.15, [
        // Misconfigured: Fajr after sunrise, Dhuhr after Asr start (15:50).
        { prayer: 'Fajr', azaan: '09:00', jamaat: '09:30' },
        { prayer: 'Dhuhr', azaan: '17:00', jamaat: '17:30' },
        { prayer: 'Asr', azaan: '16:15', jamaat: '16:30' },
      ]),
      makeMosque('good', 'Valid Masjid', 0.5, [
        { prayer: 'Dhuhr', azaan: '13:15', jamaat: '13:45' },
        { prayer: 'Asr', azaan: '16:20', jamaat: '16:45' },
      ]),
    ];

    // At 10:00 AM, Fajr period ended at sunrise (06:55), and Bad Config Masjid's Dhuhr (17:30)
    // is past Asr start (15:50) -> picks Valid Masjid's Dhuhr (13:45).
    const morning = selectSmartUpcomingJamaat(
      mosquesWithBadDhuhr,
      ist('2026-12-22T10:00:00'),
      samplePeriods,
    );
    expect(morning?.mosque.name).toBe('Valid Masjid');
    expect(morning?.prayer).toBe('Dhuhr');

    // At 4:00 PM (after Asr start 15:50), Dhuhr period has completely ended -> picks nearest Asr.
    const afternoon = selectSmartUpcomingJamaat(
      mosquesWithBadDhuhr,
      ist('2026-12-22T16:00:00'),
      samplePeriods,
    );
    expect(afternoon?.mosque.name).toBe('Bad Config Masjid');
    expect(afternoon?.prayer).toBe('Asr');
  });

  test('does not apply stale previous-day periods after midnight rollover', () => {
    const yesterdayPeriods: PrayerPeriodMap = {
      ...samplePeriods,
      date: '2026-12-21',
    };
    const selected = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-22T00:15:00'),
      yesterdayPeriods,
    );
    expect(selected?.mosque.name).toBe('Mosque A');
    expect(selected?.prayer).toBe('Fajr');
    expect(selected?.tomorrow).toBe(false);
  });

  test('handles missing, null, empty, and invalid prayer timings gracefully', () => {
    const mixed = [
      makeMosque('empty', 'Empty Masjid', 0.1, []),
      makeMosque('invalid', 'Invalid Masjid', 0.2, [
        { prayer: 'Dhuhr', azaan: '', jamaat: '' },
        { prayer: 'Dhuhr', azaan: '12:30', jamaat: '25:99' },
        {
          prayer: 'Asr',
          azaan: '16:00',
          jamaat: null as unknown as string,
        },
      ]),
      makeMosque('valid', 'Valid Masjid', 0.5, [
        { prayer: 'Dhuhr', azaan: '13:00', jamaat: '13:30' },
      ]),
    ];

    const selected = selectSmartUpcomingJamaat(
      mixed,
      ist('2026-12-22T13:00:00'),
      samplePeriods,
    );
    expect(selected?.mosque.name).toBe('Valid Masjid');
    expect(selected?.prayer).toBe('Dhuhr');
  });

  test('transitions to next-day Fajr after all today Jamaats pass and handles midnight', () => {
    const lateNight = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-22T23:30:00'),
      samplePeriods,
    );
    expect(lateNight?.mosque.name).toBe('Mosque A');
    expect(lateNight?.prayer).toBe('Fajr');
    expect(lateNight?.time).toBe('06:00 AM');
    expect(lateNight?.tomorrow).toBe(true);

    const afterMidnight = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-23T00:05:00'),
      samplePeriods,
    );
    expect(afterMidnight?.mosque.name).toBe('Mosque A');
    expect(afterMidnight?.prayer).toBe('Fajr');
    expect(afterMidnight?.tomorrow).toBe(false);
  });

  test('handles Friday Jummah services and falls back to second mosque', () => {
    const fridayMosques = [
      makeMosque('j1', 'Masjid One', 0.2, [
        { prayer: 'Dhuhr', azaan: '12:45', jamaat: '13:15' },
        { prayer: 'Jummah', azaan: '12:45', jamaat: '13:15' },
        { prayer: 'Jummah', azaan: '13:30', jamaat: '13:45' },
      ]),
      makeMosque('j2', 'Masjid Two', 0.4, [
        { prayer: 'Jummah', azaan: '13:45', jamaat: '14:00' },
      ]),
    ];

    // Friday 2026-12-18 at 1:20 PM -> Masjid One's second Jummah (1:45 PM)
    const firstFallback = selectSmartUpcomingJamaat(
      fridayMosques,
      ist('2026-12-18T13:20:00'),
    );
    expect(firstFallback?.mosque.name).toBe('Masjid One');
    expect(firstFallback?.prayer).toBe('Jummah');
    expect(firstFallback?.time).toBe('01:45 PM');

    // Friday 2026-12-18 at 1:50 PM -> Masjid Two's Jummah (2:00 PM)
    const secondFallback = selectSmartUpcomingJamaat(
      fridayMosques,
      ist('2026-12-18T13:50:00'),
    );
    expect(secondFallback?.mosque.name).toBe('Masjid Two');
    expect(secondFallback?.prayer).toBe('Jummah');
    expect(secondFallback?.time).toBe('02:00 PM');
  });

  test('returns null for empty mosque list or when no mosque has valid timings', () => {
    expect(
      selectSmartUpcomingJamaat([], ist('2026-12-22T13:00:00'), samplePeriods),
    ).toBeNull();
    expect(
      selectSmartUpcomingJamaat(
        [makeMosque('x', 'Empty Masjid', 0.2, [])],
        ist('2026-12-22T13:00:00'),
        samplePeriods,
      ),
    ).toBeNull();
  });

  test('formats distances in meters under 1 km and kilometers at or above 1 km', () => {
    expect(formatMosqueDistance(0.2)).toBe('200 m');
    expect(formatMosqueDistance(0.85)).toBe('850 m');
    expect(formatMosqueDistance(1)).toBe('1.00 km');
    expect(formatMosqueDistance(2.345)).toBe('2.35 km');
    expect(formatMosqueDistance(NaN)).toBeNull();
  });
});

describe('useSmartUpcomingJamaat automatic updates & NextJamaatCard', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('automatically switches to the next eligible mosque when Jamaat time passes', async () => {
    jest.useFakeTimers();
    const clearSpy = jest.spyOn(globalThis, 'clearTimeout');
    const baseTime = ist('2026-12-22T13:14:55');
    jest.setSystemTime(baseTime);

    const latestRef: { current: ReturnType<typeof useSmartUpcomingJamaat> } = {
      current: null,
    };
    function Probe({ now }: { now: Date }) {
      latestRef.current = useSmartUpcomingJamaat(
        exampleMosques,
        now,
        samplePeriods,
      );
      return null;
    }

    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(<Probe now={baseTime} />);
    });
    expect(latestRef.current?.mosque.name).toBe('Mosque A');
    expect(latestRef.current?.time).toBe('01:15 PM');

    // Advance clock past Mosque A's 1:15 PM Jamaat (5s + 50ms buffer).
    await act(async () => {
      jest.advanceTimersByTime(5100);
    });
    expect(latestRef.current?.mosque.name).toBe('Mosque B');
    expect(latestRef.current?.prayer).toBe('Dhuhr');
    expect(latestRef.current?.time).toBe('01:30 PM');

    // Unmounting clears the scheduled timer cleanly.
    const clearsBeforeUnmount = clearSpy.mock.calls.length;
    await act(async () => {
      renderer.unmount();
    });
    expect(clearSpy.mock.calls.length).toBeGreaterThan(clearsBeforeUnmount);
    clearSpy.mockRestore();
  });

  test('NextJamaatCard renders mosque name, distance, timings, press action, and empty state', async () => {
    const t = (key: string) =>
      ({
        upcomingPrayer: 'Upcoming Prayer',
        jamaatIn: 'Jamaat in',
        hours: 'Hours',
        minutes: 'Minutes',
        seconds: 'Seconds',
        azaan: 'Azaan',
        jamaat: 'Jamaat',
        unavailable: 'Timings unavailable',
      }[key] ?? key);

    const selected = selectSmartUpcomingJamaat(
      exampleMosques,
      ist('2026-12-22T13:20:00'),
      samplePeriods,
    );
    const onPress = jest.fn();

    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(
        <ThemeContext.Provider value="dark">
          <NextJamaatCard next={selected} t={t} onPress={onPress} />
        </ThemeContext.Provider>,
      );
    });

    const texts = renderer.root.findAllByType(Text).map(n => n.props.children);
    expect(texts).toContain('Dhuhr');
    expect(texts).toContain('Mosque B · 400 m');
    expect(texts).toContain('1:15 PM');
    expect(texts).toContain('01:30 PM');

    await act(async () => {
      renderer.root
        .findAllByProps({
          testID: 'next-jamaat-card',
          accessibilityRole: 'button',
        })
        .find(node => typeof node.props.onPress === 'function')!
        .props.onPress();
    });
    expect(onPress).toHaveBeenCalledWith(
      expect.objectContaining({
        mosqueId: 'm-b',
        placeId: 'p-b',
        name: 'Mosque B',
      }),
    );

    await act(async () => {
      renderer.update(
        <ThemeContext.Provider value="light">
          <NextJamaatCard next={null} t={t} onPress={onPress} />
        </ThemeContext.Provider>,
      );
    });
    const emptyTexts = renderer.root
      .findAllByType(Text)
      .map(n => n.props.children);
    expect(emptyTexts).toContain('Timings unavailable');
    expect(
      renderer.root
        .findAllByProps({ testID: 'next-jamaat-card' })
        .filter(node => typeof node.props.onPress === 'function'),
    ).toHaveLength(0);

    await act(async () => renderer.unmount());
  });
});
