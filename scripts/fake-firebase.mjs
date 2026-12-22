// Minimal in-memory stand-ins for Firestore (Admin SDK subset), Auth and Storage.
// Used only by scripts/test-admin.mjs.
export function createFakes() {
  const store = new Map(); // path -> data
  let autoId = 0;
  const DEL = { __delete: true };
  const clone = (x) => (x === undefined ? x : structuredClone(x));
  const applyPatch = (base, patch) => {
    const out = { ...base };
    for (const [k, v] of Object.entries(patch)) { if (v && v.__delete) delete out[k]; else out[k] = clone(v); }
    return out;
  };
  const snapOf = (path, id) => ({
    id, exists: store.has(path), ref: docRef(path), data: () => clone(store.get(path)),
  });
  function docRef(path) {
    const parts = path.split('/');
    return {
      id: parts[parts.length - 1], path,
      get: async () => snapOf(path, parts[parts.length - 1]),
      set: async (data, opts) => { store.set(path, opts?.merge ? applyPatch(store.get(path) || {}, data) : applyPatch({}, data)); },
      update: async (patch) => { if (!store.has(path)) throw new Error('NOT_FOUND ' + path); store.set(path, applyPatch(store.get(path), patch)); },
      delete: async () => { store.delete(path); },
      collection: (name) => collRef(`${path}/${name}`),
    };
  }
  function collRef(path, filters = [], order = null, lim = null) {
    const depth = path.split('/').length;
    const rows = () => {
      let r = [...store.keys()].filter((k) => k.startsWith(path + '/') && k.split('/').length === depth + 1)
        .map((k) => snapOf(k, k.split('/').pop()));
      for (const [f, op, v] of filters) {
        r = r.filter((d) => {
          const val = d.data()[f];
          if (op === '==') return val === v;
          if (op === 'in') return v.includes(val);
          if (op === '<') return (val?.getTime ? val.getTime() : val) < (v?.getTime ? v.getTime() : v);
          throw new Error('op ' + op);
        });
      }
      if (order) r.sort((a, b) => {
        const g = (d) => { const x = d.data()[order[0]]; return x?.getTime ? x.getTime() : x; };
        return order[1] === 'desc' ? g(b) - g(a) : g(a) - g(b);
      });
      if (lim != null) r = r.slice(0, lim);
      return r;
    };
    const q = {
      path,
      doc: (id) => docRef(`${path}/${id || 'auto' + ++autoId}`),
      add: async (data) => { const ref = docRef(`${path}/auto${++autoId}`); await ref.set(data); return ref; },
      where: (f, op, v) => collRef(path, [...filters, [f, op, v]], order, lim),
      orderBy: (f, dir = 'asc') => collRef(path, filters, [f, dir], lim),
      limit: (n) => collRef(path, filters, order, n),
      get: async () => { const d = rows(); return { docs: d, empty: d.length === 0, size: d.length }; },
      count: () => ({ get: async () => ({ data: () => ({ count: rows().length }) }) }),
    };
    return q;
  }
  let txQueue = Promise.resolve();
  const runTx = async (fn) => {
    const ops = [];
    const tx = {
      get: async (x) => x.get(),
      set: (ref, data, opts) => ops.push(() => ref.set(data, opts)),
      update: (ref, patch) => ops.push(() => ref.update(patch)),
      delete: (ref) => ops.push(() => ref.delete()),
    };
    const r = await fn(tx);
    for (const o of ops) await o();
    return r;
  };
  const db = {
    collection: (name) => collRef(name),
    doc: (path) => docRef(path),
    collectionGroup: (name) => {
      const rows = () => [...store.keys()].filter((k) => { const p = k.split('/'); return p.length % 2 === 0 && p[p.length - 2] === name; })
        .map((k) => snapOf(k, k.split('/').pop()));
      const q = { limit: () => q, get: async () => { const d = rows(); return { docs: d, empty: !d.length, size: d.length }; } };
      return q;
    },
    batch: () => {
      const ops = [];
      return {
        set: (ref, data, opts) => ops.push(() => ref.set(data, opts)),
        update: (ref, patch) => ops.push(() => ref.update(patch)),
        delete: (ref) => ops.push(() => ref.delete()),
        commit: async () => { for (const o of ops) await o(); },
      };
    },
    // One at a time, like Firestore: a second transaction on the same data sees the first one's result.
    runTransaction: (fn) => { const run = txQueue.then(() => runTx(fn)); txQueue = run.catch(() => {}); return run; },

    recursiveDelete: async (ref) => { for (const k of [...store.keys()]) if (k === ref.path || k.startsWith(ref.path + '/')) store.delete(k); },
  };

  // ---- Auth ----
  const authUsers = new Map(); // uid -> {uid,email,disabled}
  const tokens = new Map();    // token -> decoded
  let uidSeq = 0;
  const calls = { revoked: [], created: [], deleted: [], disabled: [], emails: [] };
  const auth = {
    verifyIdToken: async (t) => { if (!tokens.has(t)) throw new Error('bad token'); return tokens.get(t); },
    getUserByEmail: async (email) => { const u = [...authUsers.values()].find((x) => x.email === email); if (!u) { const e = new Error('nf'); e.code = 'auth/user-not-found'; throw e; } return u; },
    createUser: async ({ email, displayName }) => { const u = { uid: 'uid' + ++uidSeq, email, displayName, disabled: false }; authUsers.set(u.uid, u); calls.created.push(u.uid); return u; },
    updateUser: async (uid, patch) => { Object.assign(authUsers.get(uid) || {}, patch); if (patch.disabled) calls.disabled.push(uid); },
    deleteUser: async (uid) => { authUsers.delete(uid); calls.deleted.push(uid); },
    revokeUserSessions: async (uid) => { calls.revoked.push(uid); },
  };
  const files = new Set();
  const deleted = [];
  const bucket = { file: (p) => ({ delete: async () => { files.delete(p); deleted.push(p); } }) };
  const deps = {
    db, auth, bucket, bucketName: 'test-bucket',
    now: () => new Date(),
    serverTimestamp: () => new Date(),
    deleteField: () => DEL,
    randomPassword: () => 'pw-' + Math.random(),
    sendResetEmail: async (email) => { calls.emails.push(email); return { sent: true }; },
    generateLink: async () => 'https://example/link',
  };
  return { deps, store, authUsers, tokens, calls, files, deleted, DEL };
}
