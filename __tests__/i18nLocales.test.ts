jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

import i18n, { initI18nForTests } from '../src/i18n';
import ko from '../src/i18n/locales/ko';
import en from '../src/i18n/locales/en';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const out: string[] = [];
  for (const key of Object.keys(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      out.push(...flattenKeys(value as Record<string, unknown>, path));
    } else {
      out.push(path);
    }
  }
  return out;
}

const PATH_LINK_I18N_KEYS = [
  'pathLink.watchDemo',
  'pathLink.watchDemoSetting.label',
  'pathLink.watchDemoSetting.on',
  'pathLink.watchDemoSetting.off',
  'pathLink.legendFinish',
  'pathLink.fillRemaining',
];

describe('i18n locales', () => {
  it('ko and en have the same translation keys', () => {
    const koKeys = new Set(flattenKeys(ko as Record<string, unknown>));
    const enKeys = new Set(flattenKeys(en as Record<string, unknown>));
    const onlyKo = [...koKeys].filter((k) => !enKeys.has(k));
    const onlyEn = [...enKeys].filter((k) => !koKeys.has(k));
    expect(onlyKo).toEqual([]);
    expect(onlyEn).toEqual([]);
  });

  it('pathLink.watchDemo is a string (not overwritten by settings object)', async () => {
    await initI18nForTests('ko');
    const koBtn = i18n.t('pathLink.watchDemo');
    expect(typeof koBtn).toBe('string');
    expect(koBtn).toContain('과정 보기');
    await initI18nForTests('en');
    const enBtn = i18n.t('pathLink.watchDemo');
    expect(typeof enBtn).toBe('string');
    expect(enBtn.toLowerCase()).toContain('watch');
  });

  it('resolves Path Link watch demo strings in ko and en', async () => {
    await initI18nForTests('ko');
    for (const key of PATH_LINK_I18N_KEYS) {
      const value = i18n.t(key);
      expect(value).not.toBe(key);
      expect(value.length).toBeGreaterThan(0);
    }
    await initI18nForTests('en');
    for (const key of PATH_LINK_I18N_KEYS) {
      const value = i18n.t(key);
      expect(value).not.toBe(key);
      expect(value.length).toBeGreaterThan(0);
    }
  });
});