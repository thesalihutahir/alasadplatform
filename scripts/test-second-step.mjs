// Tests for two-step sign-in (Super Admins): off by default, code by email, trusted devices, sign-out.
import assert from 'node:assert/strict';
import { secondStepStatus, startSecondStep, verifySecondStep, updateSecondStep, forgetDevice, secondStepOverview, maskEmail, _resetSecondStepCache } from '../lib/admin/secondStep.js';

let passed = 0; let failed = 0;
async function t(name, fn) {
  _resetSecondStepCache();
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.stack || e}`); }
}

function world() {
  const docs = new Map(); const audits = []; const mails = [];
  let clock = Date.parse('2026-12-25T10:00:00Z');
  const ref = (col, id) => ({
    id,
    get: async () => ({ exists: docs.has(`${col}/${id}`), data: () => docs.get(`${col}/${id}`), ref: ref(col, id) }),
    set: async (data, opt) => { const k = `${col}/${id}`; docs.set(k, opt?.merge ? { ...(docs.get(k) || {}), ...data } : { ...data }); },
    delete: async () => { docs.delete(`${col}/${id}`); },
  });
  const db = {
    runTransaction: async (fn) => fn({ get: (r) => r.get(), set: (r, d, o) => r.set(d, o), delete: (r) => r.delete() }),
    collection: (col) => ({
      doc: (id) => ref(col, id),
      add: async (data) => { if (col === 'audit_logs') audits.push(data); return { id: 'x' }; },
      where: (f, _op, v) => ({ get: async () => ({ docs: [...docs.entries()].filter(([k, d]) => k.startsWith(`${col}/`) && d[f] === v).map(([k, d]) => ({ id: k.split('/')[1], data: () => d })) }) }),
    }),
  };
  const deps = { db, serverTimestamp: () => 'TS', now: () => new Date(clock), sendCodeEmail: async (m) => { mails.push(m); return true; } };
  return { docs, audits, mails, deps, tick: (ms) => { clock += ms; } };
}
const req = (device = '') => ({ headers: { get: (h) => (h.toLowerCase() === 'x-admin-device' ? device : null) } });
const SUPER = { uid: 's1', email: 'sheikh@example.org', displayName: 'Sheikh', role: 'super_admin', status: 'active' };
const ADMIN = { uid: 'a1', email: 'aisha@example.org', role: 'admin', status: 'active' };
const fails = async (p, code) => { await assert.rejects(p, (e) => e.code === code); };

console.log('Two-step sign-in');
await t('off by default: nobody is asked', async () => {
  const w = world();
  assert.deepEqual(await secondStepStatus(w.deps, SUPER, req()), { required: false, ok: true });
});

await t('code by email, wrong tries counted, device trusted, then required and accepted; regular admins never asked', async () => {
  const w = world();
  await startSecondStep(w.deps, SUPER);
  const code = w.mails[0].code;
  assert.match(code, /^\d{6}$/);
  await fails(startSecondStep(w.deps, SUPER), 'too_soon');
  await fails(verifySecondStep(w.deps, SUPER, { code: code === '000000' ? '111111' : '000000' }), 'wrong_code');
  const r = await verifySecondStep(w.deps, SUPER, { code, deviceName: 'Chrome on Windows' });
  assert.match(r.deviceToken, /^[A-Za-z0-9_-]{43}$/);
  await fails(verifySecondStep(w.deps, SUPER, { code }), 'code_expired'); // used once
  // Turning on needs this device trusted.
  await fails(updateSecondStep(w.deps, SUPER, { enabled: true }, req()), 'second_step');
  await updateSecondStep(w.deps, SUPER, { enabled: true }, req(r.deviceToken));
  _resetSecondStepCache();
  assert.deepEqual(await secondStepStatus(w.deps, SUPER, req()), { required: true, ok: false });
  assert.deepEqual(await secondStepStatus(w.deps, SUPER, req(r.deviceToken)), { required: true, ok: true });
  assert.deepEqual(await secondStepStatus(w.deps, { ...SUPER, uid: 's2' }, req(r.deviceToken)), { required: true, ok: false }, 'another admin cannot use my token');
  assert.equal((await secondStepStatus(w.deps, ADMIN, req())).required, false);
  const ov = await secondStepOverview(w.deps, SUPER, req(r.deviceToken));
  assert.equal(ov.enabled, true);
  assert.equal(ov.devices.length, 1);
  assert.equal(ov.devices[0].current, true);
  // Sign-out forgets it.
  await forgetDevice(w.deps, SUPER, req(r.deviceToken));
  assert.equal((await secondStepStatus(w.deps, SUPER, req(r.deviceToken))).ok, false);
  assert.ok(w.audits.some((a) => a.action === 'auth.second_step.on'));
});

await t('five wrong tries lock the code; codes expire after 10 minutes; devices after 90 days', async () => {
  const w = world();
  await startSecondStep(w.deps, SUPER);
  const right = w.mails[0].code;
  const wrong = right === '123456' ? '654321' : '123456';
  for (let i = 0; i < 4; i++) await fails(verifySecondStep(w.deps, SUPER, { code: wrong }), 'wrong_code');
  await fails(verifySecondStep(w.deps, SUPER, { code: wrong }), 'code_expired');
  await fails(verifySecondStep(w.deps, SUPER, { code: right }), 'code_expired');
  w.tick(60_000);
  await startSecondStep(w.deps, SUPER);
  w.tick(11 * 60_000);
  await fails(verifySecondStep(w.deps, SUPER, { code: w.mails[1].code }), 'code_expired');
  w.tick(60_000);
  await startSecondStep(w.deps, SUPER);
  const { deviceToken } = await verifySecondStep(w.deps, SUPER, { code: w.mails[2].code });
  await w.deps.db.collection('security_config').doc('second_step').set({ enabled: true });
  assert.equal((await secondStepStatus(w.deps, SUPER, req(deviceToken))).ok, true);
  w.tick(91 * 86400_000); _resetSecondStepCache();
  assert.equal((await secondStepStatus(w.deps, SUPER, req(deviceToken))).ok, false);
});

await t('cannot be turned on without email; only Super Admins; mask', async () => {
  const w = world();
  await fails(updateSecondStep({ ...w.deps, sendCodeEmail: null }, SUPER, { enabled: true }, req()), 'no_email');
  await fails(startSecondStep(w.deps, ADMIN), 'forbidden');
  await fails(updateSecondStep(w.deps, ADMIN, { enabled: false }, req()), 'forbidden');
  assert.equal(maskEmail('sheikh@example.org'), 'sh••••@example.org');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
