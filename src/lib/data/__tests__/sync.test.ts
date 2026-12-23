import { expect, it } from '@jest/globals';
import { isTemporary } from '../sync';

it('retries connection, session and server faults, but not refusals', () => {
  expect([0, 401, 408, 429, 500, 503].map(isTemporary)).not.toContain(false);
  expect([400, 403, 404, 409, 422].map(isTemporary)).not.toContain(true);
});
