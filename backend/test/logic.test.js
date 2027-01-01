import test from 'node:test'; import assert from 'node:assert';
import { fallback, match, priority } from '../src/logic.js';
const c = (title, lat) => ({ title, description: 'pothole on the main road', category: 'Road Damage', location: { lat, lng: 72.87 } });
test('rules classify', () => assert.equal(fallback('Huge pothole').category, 'Road Damage'));
test('nearby matches, far does not', () => { assert.ok(match(c('Huge pothole', 19.07), c('Road broken', 19.0702))); assert.equal(match(c('a', 19.07), c('a', 19.08)), null); });
test('safety floor', () => assert.equal(priority({ severity: 10, affected: 1, hoursWaiting: 0, recurrence: 0, safety: true }).score, 75));
test('PPT weights', () => assert.equal(priority({ severity: 90, affected: 3, hoursWaiting: 57.6, recurrence: 2 }).score, 83));

import { classify, similarity } from '../src/logic.js';
test('Gemini parsing and fallback (mocked, no real call)', async t => {
  Object.assign(process.env, { GEMINI_API_KEY: 'x', GEMINI_MODEL: 'm' });
  t.after(() => { delete process.env.GEMINI_API_KEY; delete process.env.GEMINI_MODEL; });
  const reply = o => t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] })));
  reply({ category: 'Drainage', severity: 60, department: 'Storm Water', reason: 'r', similarity: 0.8 });
  assert.equal((await classify('water on street')).source, 'gemini'); assert.equal(await similarity('a', 'b'), 0.8);
  reply({ category: 'Aliens', severity: 999 });
  assert.equal((await classify('pothole')).source, 'rules'); assert.equal(await similarity('a', 'b'), null);
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  assert.equal((await classify('pothole')).category, 'Road Damage');
});
