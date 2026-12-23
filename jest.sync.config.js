// Sync tests need a database, so `npm test` leaves them out. See tests/integration/sync.test.ts.
const { jest } = require('./package.json');

module.exports = {
  preset: 'jest-expo/node',
  testMatch: ['<rootDir>/tests/integration/**/*.test.ts'],
  moduleNameMapper: jest.moduleNameMapper,
  forceExit: true,
};
