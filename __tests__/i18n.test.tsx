import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { LanguagePickerModal } from '../src/components/LanguagePickerModal';
import { ramazanDuas } from '../src/data/ramazanDuas';
import {
  SUPPORTED_LANGUAGES,
  getLocaleTag,
  isRtlLanguage,
  normalizeLanguage,
} from '../src/i18n/languages';
import { STRINGS, translate } from '../src/i18n/translations';
import { formatDisplayDate } from '../src/utils/prayerTimingUtils';
import { formatRamazanDate, formatRamazanTime } from '../src/utils/ramazanUtils';

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map(m => m[0]).sort();
}

describe('multi-language support (12 languages)', () => {
  test('registers all 12 supported languages in the expected order', () => {
    expect(SUPPORTED_LANGUAGES.map(l => l.code)).toEqual([
      'en',
      'en-translit',
      'ur',
      'ar',
      'hi',
      'mr',
      'gu',
      'ta',
      'bn',
      'ml',
      'mni',
      'as',
    ]);
  });

  test('every language defines every English key with matching placeholders', () => {
    const enKeys = Object.keys(STRINGS.en);
    expect(enKeys.length).toBeGreaterThan(200);

    for (const { code } of SUPPORTED_LANGUAGES) {
      const dict = STRINGS[code];
      expect(dict).toBeDefined();
      const missing = enKeys.filter(key => !dict[key]?.trim());
      expect({ code, missing }).toEqual({ code, missing: [] });

      for (const key of enKeys) {
        expect({
          code,
          key,
          placeholders: placeholders(dict[key]),
        }).toEqual({
          code,
          key,
          placeholders: placeholders(STRINGS.en[key]),
        });
      }
    }
  });

  test('every Ramazan dua includes title and translation for all 12 languages', () => {
    for (const dua of ramazanDuas) {
      for (const { code } of SUPPORTED_LANGUAGES) {
        expect(dua.title[code]?.trim()).toBeTruthy();
        expect(dua.translation[code]?.trim()).toBeTruthy();
      }
    }
  });

  test('marks only Urdu and Arabic as RTL languages', () => {
    const rtlCodes = SUPPORTED_LANGUAGES.filter(l => isRtlLanguage(l.code)).map(
      l => l.code,
    );
    expect(rtlCodes).toEqual(['ur', 'ar']);
  });

  test('maps every language to a safe Intl locale tag', () => {
    expect(getLocaleTag('en-translit')).toBe('en-IN');
    expect(getLocaleTag('mni')).toBe('bn-IN');
    expect(normalizeLanguage('fr')).toBe('en');
    expect(normalizeLanguage(null)).toBe('en');
    expect(normalizeLanguage('ar')).toBe('ar');

    for (const { code } of SUPPORTED_LANGUAGES) {
      expect(formatDisplayDate('2027-02-08', code)).toBeTruthy();
      expect(formatRamazanDate('2027-02-08', code)).toBeTruthy();
      expect(
        formatRamazanTime(
          Date.parse('2027-02-08T05:30:00+05:30'),
          code,
          'Asia/Kolkata',
        ),
      ).toBeTruthy();
    }
  });

  test('translate falls back to English and then the key', () => {
    expect(translate('ar', 'nonExistentKey')).toBe('nonExistentKey');
    expect(translate('en-translit', 'greeting')).toBe('Assalamu Alaikum');
  });

  test('LanguagePickerModal lists all 12 languages and confirms selection on Ok', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    let renderer!: ReactTestRenderer;

    await act(async () => {
      renderer = create(
        <LanguagePickerModal
          visible
          value="en"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />,
      );
    });

    const radios = renderer.root.findAll(
      node =>
        node.props.accessibilityRole === 'radio' &&
        typeof node.props.onPress === 'function',
    );
    expect(radios).toHaveLength(12);

    const arabicRadio = radios.find(
      node => node.props.accessibilityLabel === 'Arabic - اللغة العربية',
    );
    expect(arabicRadio).toBeDefined();

    await act(async () => arabicRadio!.props.onPress());
    expect(onConfirm).not.toHaveBeenCalled();

    const okBtn = renderer.root.findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        node.props.accessibilityLabel === 'OK' &&
        typeof node.props.onPress === 'function',
    )[0];
    await act(async () => okBtn.props.onPress());
    expect(onConfirm).toHaveBeenCalledWith('ar');

    await act(async () => renderer.unmount());
  });
});
