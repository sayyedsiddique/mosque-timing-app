import {
  subtractMinutes,
  applyAzaanDefaults,
  ExtractedPrayerTiming,
} from '../src/utils/prayerTimingParser';

describe('subtractMinutes', () => {
  it('subtracts 15 min from a 12-hour time', () => {
    expect(subtractMinutes('5:30 AM', 15)).toBe('5:15 AM');
  });

  it('subtracts 15 min crossing an hour boundary', () => {
    expect(subtractMinutes('1:10 PM', 15)).toBe('12:55 PM');
  });

  it('subtracts 30 min from 12-hour time', () => {
    expect(subtractMinutes('1:00 PM', 30)).toBe('12:30 PM');
  });

  it('subtracts 15 min from 24-hour time', () => {
    expect(subtractMinutes('17:30', 15)).toBe('17:15');
  });

  it('handles crossing midnight (24h)', () => {
    expect(subtractMinutes('00:10', 15)).toBe('23:55');
  });

  it('handles crossing midnight (12h)', () => {
    expect(subtractMinutes('12:05 AM', 15)).toBe('11:50 PM');
  });

  it('handles AM/PM boundary going from PM to AM', () => {
    expect(subtractMinutes('12:10 PM', 15)).toBe('11:55 AM');
  });

  it('returns empty string for empty input', () => {
    expect(subtractMinutes('', 15)).toBe('');
  });

  it('returns original for unparseable input', () => {
    expect(subtractMinutes('invalid', 15)).toBe('invalid');
  });

  it('subtracts 30 min crossing an hour in 12h format', () => {
    expect(subtractMinutes('1:15 PM', 30)).toBe('12:45 PM');
  });
});

describe('applyAzaanDefaults', () => {
  it('computes azaan when only azaan (treated as jamaat) is populated', () => {
    const input: ExtractedPrayerTiming[] = [
      { prayer: 'Fajr', azaan: '5:30 AM', jamaat: '' },
    ];
    const result = applyAzaanDefaults(input);
    expect(result[0].jamaat).toBe('5:30 AM');
    expect(result[0].azaan).toBe('5:15 AM');
  });

  it('computes azaan when only jamaat is populated', () => {
    const input: ExtractedPrayerTiming[] = [
      { prayer: 'Dhuhr', azaan: '', jamaat: '1:30 PM' },
    ];
    const result = applyAzaanDefaults(input);
    expect(result[0].azaan).toBe('1:15 PM');
    expect(result[0].jamaat).toBe('1:30 PM');
  });

  it('does NOT modify an explicitly provided azaan', () => {
    const input: ExtractedPrayerTiming[] = [
      { prayer: 'Asr', azaan: '4:00 PM', jamaat: '4:30 PM' },
    ];
    const result = applyAzaanDefaults(input);
    expect(result[0].azaan).toBe('4:00 PM');
    expect(result[0].jamaat).toBe('4:30 PM');
  });

  it('uses 30-min offset for Jummah', () => {
    const input: ExtractedPrayerTiming[] = [
      { prayer: 'Jummah', azaan: '1:30 PM', jamaat: '' },
    ];
    const result = applyAzaanDefaults(input);
    expect(result[0].jamaat).toBe('1:30 PM');
    expect(result[0].azaan).toBe('1:00 PM');
  });

  it('leaves rows with both times provided untouched', () => {
    const input: ExtractedPrayerTiming[] = [
      { prayer: 'Maghrib', azaan: '6:30 PM', jamaat: '6:35 PM' },
    ];
    const result = applyAzaanDefaults(input);
    expect(result[0]).toEqual(input[0]);
  });

  it('leaves rows with no times empty', () => {
    const input: ExtractedPrayerTiming[] = [
      { prayer: 'Isha', azaan: '', jamaat: '' },
    ];
    const result = applyAzaanDefaults(input);
    expect(result[0]).toEqual(input[0]);
  });

  it('handles 24h format correctly', () => {
    const input: ExtractedPrayerTiming[] = [
      { prayer: 'Fajr', azaan: '', jamaat: '05:00' },
    ];
    const result = applyAzaanDefaults(input);
    expect(result[0].azaan).toBe('04:45');
    expect(result[0].jamaat).toBe('05:00');
  });

  it('applies defaults consistently across all prayers', () => {
    const input: ExtractedPrayerTiming[] = [
      { prayer: 'Fajr',    azaan: '5:15 AM',  jamaat: '' },
      { prayer: 'Dhuhr',   azaan: '1:00 PM',  jamaat: '' },
      { prayer: 'Asr',     azaan: '4:30 PM',  jamaat: '' },
      { prayer: 'Maghrib', azaan: '6:45 PM',  jamaat: '' },
      { prayer: 'Isha',    azaan: '8:00 PM',  jamaat: '' },
      { prayer: 'Jummah',  azaan: '1:30 PM',  jamaat: '' },
    ];
    const result = applyAzaanDefaults(input);

    // Each row: original single time should become jamaat, azaan computed
    expect(result[0]).toEqual({ prayer: 'Fajr',    azaan: '5:00 AM',  jamaat: '5:15 AM', isAzaanEstimated: true });
    expect(result[1]).toEqual({ prayer: 'Dhuhr',   azaan: '12:45 PM', jamaat: '1:00 PM', isAzaanEstimated: true });
    expect(result[2]).toEqual({ prayer: 'Asr',     azaan: '4:15 PM',  jamaat: '4:30 PM', isAzaanEstimated: true });
    expect(result[3]).toEqual({ prayer: 'Maghrib', azaan: '6:30 PM',  jamaat: '6:45 PM', isAzaanEstimated: true });
    expect(result[4]).toEqual({ prayer: 'Isha',    azaan: '7:45 PM',  jamaat: '8:00 PM', isAzaanEstimated: true });
    // Jummah uses 30-min offset
    expect(result[5]).toEqual({ prayer: 'Jummah',  azaan: '1:00 PM',  jamaat: '1:30 PM', isAzaanEstimated: true });
  });
});
