import { describe, expect, it } from '@jest/globals';
import { isForAnother, readEmailLink } from '../link';
import { isListed } from '../leaked';
import { authMessage } from '../messages';
import { fieldErrors, logInForm, signUpForm } from '../validation';

describe('forms', () => {
  it('tidies the email', () =>
    expect(logInForm.parse({ email: ' Aon@Example.COM ', password: 'x' }).email).toBe('aon@example.com')); // prettier-ignore
  it('never trims or changes a password', () =>
    expect(signUpForm.parse({ email: 'a@b.co', password: ' Ten chars ' }).password).toBe(' Ten chars ')); // prettier-ignore
  it('gives one message for each field', () => {
    const result = signUpForm.safeParse({ email: 'nope', password: 'short' });
    expect(result.success).toBe(false);
    expect(Object.keys(fieldErrors(result.error!)).sort()).toEqual(['email', 'password']);
  });
});

describe('messages', () => {
  it('explains known errors and no connection', () => {
    expect(authMessage({ code: 'invalid_credentials', status: 400 })).toMatch(/don’t match/);
    expect(authMessage({ name: 'AuthRetryableFetchError', status: 0 })).toMatch(/connection/);
  });
  it('never shows a raw error', () =>
    expect(authMessage({ code: 'pg_internal_42' })).toBe('Something went wrong. Try again in a moment.')); // prettier-ignore
});

it('reads links from emails', () => {
  expect(readEmailLink('')).toBeNull();
  expect(readEmailLink('#top')).toBeNull();
  expect(readEmailLink('#access_token=a&type=recovery')).toEqual({ type: 'recovery' });
  expect(readEmailLink('#access_token=a&type=signup')).toEqual({ type: 'other' });
  expect(readEmailLink('#error=x&error_code=otp_expired')).toEqual({ error: 'otp_expired' });
});

it('finds a password in the leaked list, and ignores padding', () => {
  const list = 'AAA:3\r\nBBB:0\r\nCCC:12';
  expect(['AAA', 'BBB', 'CCC', 'DDD'].map((rest) => isListed(list, rest))).toEqual([true, false, true, false]); // prettier-ignore
});

it('knows when a link is for another account than the one logged in', () => {
  const link = (sub: string) => `#access_token=x.${btoa(JSON.stringify({ sub }))}.y&type=signup`;
  const saved = JSON.stringify({ user: { id: 'me' } });
  expect(isForAnother(link('me'), saved)).toBe(false);
  expect(isForAnother(link('someone'), saved)).toBe(true);
  expect(isForAnother('#access_token=unreadable', saved)).toBe(true);
  expect(isForAnother(link('someone'), null)).toBe(false); // nobody is logged in
  expect(isForAnother('', saved)).toBe(false);
  expect(isForAnother('#error_code=otp_expired', saved)).toBe(false);
});
