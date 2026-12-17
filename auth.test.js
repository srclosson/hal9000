import test from 'node:test';
import assert from 'node:assert/strict';
import { signInConfigured, listenHost } from './auth.js';

const ALL = { OIDC_ISSUER: 'https://auth.example.com/', OIDC_CLIENT_ID: 'hal9000', OIDC_CLIENT_SECRET: 's', SESSION_SECRET: 'x'.repeat(64) };

test('sign-in is on only when all four variables are set', () => {
  assert.equal(signInConfigured({}), false);
  assert.equal(signInConfigured(ALL), true);
});

test('a partly configured sign-in is refused, not treated as off', () => {
  const { SESSION_SECRET, ...partial } = ALL;
  assert.throws(() => signInConfigured(partial), /partly configured: set SESSION_SECRET/);
  assert.throws(() => listenHost({ OIDC_ISSUER: 'https://auth.example.com/' }), /partly configured/);
});

test('without sign-in the server listens on this computer only', () => {
  assert.deepEqual(listenHost({}), { host: '127.0.0.1', open: false });
  assert.deepEqual(listenHost({ OPEN_ACCESS: 'yes' }), { host: '127.0.0.1', open: false }, 'only OPEN_ACCESS=1 opts in');
});

test('OPEN_ACCESS=1 opts in to every interface without sign-in', () => {
  assert.deepEqual(listenHost({ OPEN_ACCESS: '1' }), { host: undefined, open: true });
});

test('with sign-in the server listens everywhere and is not open', () => {
  assert.deepEqual(listenHost(ALL), { host: undefined, open: false });
  assert.deepEqual(listenHost({ ...ALL, OPEN_ACCESS: '1' }), { host: undefined, open: false });
});
