// npx tsx scripts/test-app-errors.mjs
import assert from 'node:assert/strict';
import { cleanReport, saveReport, listReports, purgeOld } from '../lib/appErrors.js';

let passed = 0; let failed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack}`); } };

function fakeDb() {
  const rows = [];
  const col = { add: async (d) => { rows.push({ id: `r${rows.length}`, ...d }); },
    where: (f, op, v) => ({ limit: () => ({ get: async () => { const m = rows.filter((r) => r[f] < v); return { size: m.length, docs: m.map((r) => ({ ref: { delete: async () => rows.splice(rows.indexOf(r), 1) } })) }; } }) }),
    orderBy: () => ({ limit: () => ({ get: async () => ({ docs: [...rows].reverse().map((r) => ({ id: r.id, data: () => r })) }) }) }),
  };
  return { rows, collection: () => col };
}

await t('reports are trimmed, emails and phone numbers removed, app required', async () => {
  const r = cleanReport({ app: 'public', version: '1.2.0', android: 14, message: 'Crash for musa@example.com call +234 803 123 4567', stack: 'x'.repeat(5000) });
  assert.equal(r.message, 'Crash for [email] call [number]');
  assert.equal(r.stack.length, 4000);
  assert.equal(r.android, '14');
  assert.throws(() => cleanReport({ app: 'other', message: 'x' }));
  assert.throws(() => cleanReport({ app: 'admin', message: '' }));
});

await t('Super Admins see repeats grouped; old ones are deleted after 90 days', async () => {
  const db = fakeDb();
  let now = new Date('2026-01-01T00:00:00Z');
  const deps = { db, now: () => now };
  await saveReport(deps, { app: 'admin', version: '1', message: 'Boom' });
  now = new Date('2026-03-01T00:00:00Z');
  await saveReport(deps, { app: 'admin', version: '2', message: 'Boom' });
  await saveReport(deps, { app: 'public', message: 'Other' });
  await assert.rejects(listReports(deps, { role: 'admin' }));
  let out = await listReports(deps, { role: 'super_admin' });
  assert.equal(out.reports.length, 2);
  assert.equal(out.reports.find((r) => r.message === 'Boom').count, 2);
  now = new Date('2026-04-15T00:00:00Z');
  assert.equal(await purgeOld(deps), 1);
  out = await listReports(deps, { role: 'super_admin' });
  assert.equal(out.reports.find((r) => r.message === 'Boom').count, 1);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
