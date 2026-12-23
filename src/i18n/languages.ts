import type { Language } from '../types';

export type LanguageMeta = {
  code: Language;
  /** Label displayed in the language picker modal. */
  label: string;
  /** Name written in the language's own script. */
  nativeName: string;
  /** Safe BCP-47 locale tag for Intl formatting and native reverse geocoding. */
  locale: string;
  /** Whether the language reads right-to-left. */
  isRtl: boolean;
};

export const SUPPORTED_LANGUAGES: readonly LanguageMeta[] = [
  {
    code: 'en',
    label: 'English',
    nativeName: 'English',
    locale: 'en-GB',
    isRtl: false,
  },
  {
    code: 'en-translit',
    label: 'English-Transliteration',
    nativeName: 'English-Transliteration',
    locale: 'en-IN',
    isRtl: false,
  },
  {
    code: 'ur',
    label: 'Urdu - اردو',
    nativeName: 'اردو',
    locale: 'ur-PK',
    isRtl: true,
  },
  {
    code: 'ar',
    label: 'Arabic - اللغة العربية',
    nativeName: 'اللغة العربية',
    locale: 'ar',
    isRtl: true,
  },
  {
    code: 'hi',
    label: 'हिंदी - Hindi',
    nativeName: 'हिंदी',
    locale: 'hi-IN',
    isRtl: false,
  },
  {
    code: 'mr',
    label: 'मराठी - Marathi',
    nativeName: 'मराठी',
    locale: 'mr-IN',
    isRtl: false,
  },
  {
    code: 'gu',
    label: 'ગુજરાતી - Gujarati',
    nativeName: 'ગુજરાતી',
    locale: 'gu-IN',
    isRtl: false,
  },
  {
    code: 'ta',
    label: 'தமிழ் - Tamil',
    nativeName: 'தமிழ்',
    locale: 'ta-IN',
    isRtl: false,
  },
  {
    code: 'bn',
    label: 'বাঙালি - Bengali',
    nativeName: 'বাঙালি',
    locale: 'bn-IN',
    isRtl: false,
  },
  {
    code: 'ml',
    label: 'മലയാളം - Malayalam',
    nativeName: 'മലയാളം',
    locale: 'ml-IN',
    isRtl: false,
  },
  {
    code: 'mni',
    label: 'মৈতৈলোন্ - Manipuri',
    nativeName: 'মৈতৈলোন্',
    // Manipuri here uses Bengali script; bn-IN gives consistent Intl/Geocoder support.
    locale: 'bn-IN',
    isRtl: false,
  },
  {
    code: 'as',
    label: 'অসমীয়া - Assamese',
    nativeName: 'অসমীয়া',
    locale: 'as-IN',
    isRtl: false,
  },
];

const LANGUAGE_MAP: Record<Language, LanguageMeta> = SUPPORTED_LANGUAGES.reduce(
  (acc, meta) => {
    acc[meta.code] = meta;
    return acc;
  },
  {} as Record<Language, LanguageMeta>,
);

export function isLanguage(value: unknown): value is Language {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, value)
  );
}

export function normalizeLanguage(value: unknown): Language {
  return isLanguage(value) ? value : 'en';
}

export function getLanguageMeta(language: Language): LanguageMeta {
  return LANGUAGE_MAP[language] ?? LANGUAGE_MAP.en;
}

export function getLocaleTag(language: Language): string {
  return getLanguageMeta(language).locale;
}

export function isRtlLanguage(language: Language): boolean {
  return getLanguageMeta(language).isRtl;
}
