/**
 * Jest test setup file.
 * Runs before each test suite.
 */

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-unit-tests-only';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test_db';

// Suppress console output during tests
// Comment out for debugging
// jest.spyOn(console, 'log').mockImplementation(() => {});
// jest.spyOn(console, 'info').mockImplementation(() => {});
// jest.spyOn(console, 'warn').mockImplementation(() => {});
