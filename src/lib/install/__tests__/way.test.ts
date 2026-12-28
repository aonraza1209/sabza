import { expect, test } from '@jest/globals';
import { isPhone, wayToInstall } from '../way';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1'; // prettier-ignore
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15'; // prettier-ignore
const ANDROID = 'Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/146.0.0.0 Safari/537.36'; // prettier-ignore

const way = (userAgent: string, more: object = {}) =>
  wayToInstall({ userAgent, touchPoints: 0, standalone: false, canAsk: false, ...more });

test('phones without a button get the steps for their own browser', () => {
  expect(way(IPHONE, { touchPoints: 5 })).toBe('apple');
  expect(way(ANDROID, { touchPoints: 5 })).toBe('android');
});

test('an iPad says it is a Mac, and is told apart by its touch screen', () => {
  expect(way(MAC, { touchPoints: 5 })).toBe('apple');
  expect(way(MAC)).toBe('elsewhere');
});

test('the browser’s own question comes before steps', () => {
  expect(way(ANDROID, { canAsk: true })).toBe('ask');
  expect(way(WINDOWS, { canAsk: true })).toBe('ask');
  expect(way(WINDOWS)).toBe('elsewhere');
});

test('an installed app is never offered again', () => {
  expect(way(IPHONE, { standalone: true })).toBe('installed');
  expect(way(ANDROID, { standalone: true, canAsk: true })).toBe('installed');
});

test('a touch screen alone doesn’t make a computer a phone', () => {
  expect(isPhone(WINDOWS, 10)).toBe(false);
  expect(isPhone(ANDROID, 5)).toBe(true);
});
