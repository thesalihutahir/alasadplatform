/**
 * The Cloudflare Stream relay ("path: relay"): the phone sends one stream to a live input on the foundation's
 * Cloudflare account, and Cloudflare copies it to each platform (simulcast outputs). Up to 50 outputs.
 *
 * Settings on the hosting (owner adds them, never in chat): CF_STREAM_ACCOUNT_ID, CF_STREAM_API_TOKEN (Stream:Edit).
 * The live input is made once and its uid kept in live_config/main.relay { inputUid }.
 * Recording on Cloudflare is off: the phone keeps the recording, so no Stream storage is used.
 */
export function relayConfigured(env = process.env) {
  return Boolean(env.CF_STREAM_ACCOUNT_ID?.trim() && env.CF_STREAM_API_TOKEN?.trim());
}

export function makeRelay({ fetchImpl = fetch, env = process.env } = {}) {
  const base = `https://api.cloudflare.com/client/v4/accounts/${env.CF_STREAM_ACCOUNT_ID?.trim()}/stream/live_inputs`;
  async function call(path, method = 'GET', body) {
    const res = await fetchImpl(`${base}${path}`, {
      method, headers: { Authorization: `Bearer ${env.CF_STREAM_API_TOKEN?.trim()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) throw new Error(json.errors?.[0]?.message || `Cloudflare answered ${res.status}`);
    return json.result;
  }
  return {
    async ensureInput(uid) {
      if (uid) { try { return await call(`/${uid}`); } catch { /* gone: make a new one */ } }
      return call('', 'POST', { meta: { name: 'Al-Asad live relay' }, recording: { mode: 'off' }, enabled: true });
    },
    /** Makes the input's outputs exactly these targets [{id, server, key}]. Returns [{id, uid}]. */
    async setOutputs(uid, targets) {
      const existing = (await call(`/${uid}/outputs`)) || [];
      await Promise.all(existing.map((o) => call(`/${uid}/outputs/${o.uid}`, 'DELETE').catch(() => {})));
      const made = [];
      for (const t of targets) {
        const o = await call(`/${uid}/outputs`, 'POST', { url: t.server, streamKey: t.key, enabled: true });
        made.push({ id: t.id, uid: o.uid });
      }
      return made;
    },
    async clearOutputs(uid) {
      const existing = (await call(`/${uid}/outputs`)) || [];
      await Promise.all(existing.map((o) => call(`/${uid}/outputs/${o.uid}`, 'DELETE').catch(() => {})));
    },
    /** { connected, outputs:[{uid, enabled}] } — Cloudflare reports the input's state, not each output's. */
    async status(uid) {
      const [input, outputs] = await Promise.all([call(`/${uid}`), call(`/${uid}/outputs`)]);
      const st = input?.status;
      const connected = st === 'connected' || st?.current?.state === 'connected';
      return { connected, outputs: (outputs || []).map((o) => ({ uid: o.uid, enabled: o.enabled !== false })) };
    },
  };
}
