import { expect, it } from '@jest/globals';
import { asFailure, settingsForm, zoneOptions, zoneWords } from '../words';

it('words time zones plainly', () => {
  expect(zoneWords('Asia/Dubai')).toBe('Asia, Dubai');
  expect(zoneWords('America/Argentina/Buenos_Aires')).toBe('America, Argentina, Buenos Aires');
});

it('offers the time zone in use once, also when the device doesn’t know it', () => {
  const values = (zone: string) => zoneOptions(zone).map(([value]) => value);
  expect(values('Asia/Dubai').filter((z) => z === 'Asia/Dubai')).toHaveLength(1);
  expect(values('Old/Zone')).toContain('Old/Zone');
});

it('tidies the household’s name, and needs one', () => {
  expect(settingsForm.parse({ name: ' Home ', timeZone: 'Asia/Dubai' }).name).toBe('Home');
  expect(settingsForm.safeParse({ name: ' ', timeZone: 'Asia/Dubai' }).success).toBe(false);
});

it('hands problems to the form', () => {
  expect(asFailure(null)).toBeNull();
  expect(asFailure('offline')).toEqual({ status: 0 });
});
