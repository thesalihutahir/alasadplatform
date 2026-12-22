import { buildAudit } from './audit';
import { COLLECTIONS, PUBLISH_STATES } from './collections';
import { ApiError } from './errors';
import { collectStoragePaths, R2_PREFIX } from './storageRefs';
import { deleteStoragePaths, titleOf } from './writeService';
import { sendPush } from '../push/service';
import { PRIMARY_ADMIN_UID, ROLE, STATUS } from '../roles';

const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : Number(t) || 0);
const publishCols = () => Object.keys(COLLECTIONS).filter((c) => COLLECTIONS[c].publishState);

// ------------------------------------------------ scheduled publishing ----------
/** Flip Scheduled -> Published when their time has come. Safe to call at any time. */
export async function publishDue(deps) {
  const now = deps.now().getTime();
  let published = 0;
  let notified = 0;
  for (const col of publishCols()) {
    const snap = await deps.db.collection(col).where('status', '==', 'Scheduled').get();
    const due = snap.docs.filter((d) => ms(d.data().publishAt) && ms(d.data().publishAt) <= now);
    for (const d of due) {
      // Two visitors can trigger this at the same moment. Only the one that flips the status goes on to notify.
      const data = await deps.db.runTransaction(async (tx) => {
        const cur = await tx.get(d.ref);
        const x = cur.exists ? cur.data() : null;
        if (!x || x.status !== 'Scheduled' || !(ms(x.publishAt) && ms(x.publishAt) <= now)) return null;
        tx.update(d.ref, { status: 'Published', publishedAt: deps.serverTimestamp(), updatedAt: deps.serverTimestamp(), ...(x.notifyOnPublish ? { notifyOnPublish: null } : {}) });
        tx.set(deps.db.collection('audit_logs').doc(), buildAudit(deps, {
          actor: null, action: `content.${col}.auto_publish`, category: 'system',
          entity: { type: col, id: d.id, title: titleOf(COLLECTIONS[col], x), path: `${col}/${d.id}` },
          summary: `Scheduled ${COLLECTIONS[col].label} published automatically` }));
        return x;
      });
      if (!data) continue;
      published += 1;
      if (data.notifyOnPublish && deps.sendPush) {
        const { title, body, image } = data.notifyOnPublish;
        try { await sendPush(deps, null, { title, body, image, item: { collection: col, id: d.id } }); notified += 1; }
        catch (e) { console.error('scheduled notification not sent:', e?.message || e); } // the failure is in the activity log
      }
    }
  }
  return { published, notified };
}

// ----------------------------------------------------------- dashboard ----------
export async function dashboardStats(deps) {
  const cols = Object.keys(COLLECTIONS).filter((c) => !COLLECTIONS[c].settings);
  const entries = await Promise.all(cols.map(async (col) => {
    const cfg = COLLECTIONS[col];
    const ref = deps.db.collection(col);
    const entry = { label: cfg.label };
    const jobs = [ref.count().get().then((r) => { entry.total = r.data().count; })];
    if (cfg.trash) jobs.push(ref.where('trashed', '==', true).count().get().then((r) => { entry.trashed = r.data().count; }));
    if (cfg.publishState) {
      for (const st of PUBLISH_STATES) jobs.push(ref.where('status', '==', st).count().get().then((r) => { entry[st.toLowerCase()] = r.data().count; }));
    }
    await Promise.all(jobs);
    return [col, entry];
  }));
  return Object.fromEntries(entries);
}

// ------------------------------------------------------ storage health ----------
const REFERENCE_SOURCES = Object.keys(COLLECTIONS);

export async function scanStorage(deps) {
  const referenced = new Set();
  for (const col of REFERENCE_SOURCES) {
    const snap = await deps.db.collection(col).get();
    snap.docs.forEach((d) => collectStoragePaths(d.data(), deps.bucketName, referenced));
  }
  // version history keeps older files alive so a restore never breaks
  try {
    const revs = await deps.db.collectionGroup('revisions').get();
    revs.docs.forEach((d) => collectStoragePaths(d.data(), deps.bucketName, referenced));
  } catch { /* none yet */ }
  const users = await deps.db.collection('users').get();
  users.docs.forEach((d) => collectStoragePaths(d.data(), deps.bucketName, referenced));

  const [files] = await deps.bucket.getFiles();
  const dayAgo = deps.now().getTime() - 24 * 60 * 60 * 1000;
  const orphans = [];
  let totalBytes = 0;
  for (const f of files) {
    const size = Number(f.metadata?.size || 0);
    totalBytes += size;
    if (f.name.endsWith('/')) continue;
    if (referenced.has(f.name)) continue;
    if (/^(donation_receipts|avatars)\//.test(f.name)) continue;
    const created = Date.parse(f.metadata?.timeCreated || '') || 0;
    if (created > dayAgo) continue; // may be an upload still being attached
    orphans.push({ path: f.name, size, created });
  }
  // Uploaded videos live in their own bucket.
  const videos = deps.videos ? await deps.videos.list() : [];
  for (const v of videos) {
    totalBytes += v.size;
    const path = R2_PREFIX + v.key;
    if (!referenced.has(path) && v.created <= dayAgo) orphans.push({ path, size: v.size, created: v.created });
  }
  orphans.sort((a, b) => b.size - a.size);
  return { ok: true, fileCount: files.length + videos.length, totalBytes, referencedCount: referenced.size,
    orphans: orphans.slice(0, 500), orphanBytes: orphans.reduce((s, o) => s + o.size, 0), orphanCount: orphans.length };
}

export async function deleteOrphans(deps, caller, paths, ctx) {
  if (!Array.isArray(paths) || !paths.length) throw new ApiError(400, 'bad_request', 'Select files first.');
  const scan = await scanStorage(deps);
  const allowed = new Set(scan.orphans.map((o) => o.path));
  const safe = paths.filter((p) => allowed.has(p)).slice(0, 200); // only verified orphans
  const n = await deleteStoragePaths(deps, safe);
  await deps.db.collection('audit_logs').add(buildAudit(deps, {
    actor: caller, action: 'media.storage.cleanup', category: 'media',
    entity: { type: 'storage', id: '', title: 'Unused files' }, summary: `Deleted ${n} unused file(s) from storage`, ctx }));
  return { ok: true, deleted: n, skipped: paths.length - safe.length };
}

// ------------------------------------------------------------ migration ----------
/** Idempotent one-click data migration (primary account only). */
export async function runMigration(deps, caller, ctx) {
  const report = { statusBackfilled: 0, relationsLinked: 0, settingsCopied: [], legacyAdmins: 0 };
  const commitChunks = async (ops) => {
    for (let i = 0; i < ops.length; i += 400) {
      const b = deps.db.batch();
      ops.slice(i, i + 400).forEach((fn) => fn(b));
      await b.commit();
    }
  };

  // 1) publish-state default for existing media records
  for (const col of ['audios', 'videos', 'podcasts', 'ebooks', 'gallery_photos']) {
    const snap = await deps.db.collection(col).get();
    const ops = snap.docs.filter((d) => !d.data().status).map((d) => (b) => b.update(d.ref, { status: 'Published' }));
    report.statusBackfilled += ops.length;
    await commitChunks(ops);
  }
  // 2) id links by matching titles
  for (const col of Object.keys(COLLECTIONS)) {
    for (const rel of COLLECTIONS[col].relations || []) {
      const parents = await deps.db.collection(rel.parent).get();
      const byTitle = new Map(parents.docs.map((p) => [String(p.data().title || '').trim(), p.id]));
      const snap = await deps.db.collection(col).get();
      const ops = [];
      snap.docs.forEach((d) => {
        const data = d.data();
        const title = String(data[rel.field] || '').trim();
        const wanted = title ? (byTitle.get(title) || '') : '';
        if ((data[rel.idField] || '') !== wanted) ops.push((b) => b.update(d.ref, { [rel.idField]: wanted }));
      });
      report.relationsLinked += ops.length;
      await commitChunks(ops);
    }
  }
  // 3) public-readable copies of the homepage + integrations settings
  for (const name of ['homepage', 'integrations']) {
    const from = await deps.db.collection('settings').doc(name).get();
    const to = await deps.db.collection('general_settings').doc(name).get();
    if (from.exists && !to.exists) {
      await deps.db.collection('general_settings').doc(name).set({ ...from.data(), migratedAt: deps.serverTimestamp() });
      report.settingsCopied.push(name);
    }
  }
  // 4) legacy role names
  const users = await deps.db.collection('users').get();
  const legacy = users.docs.filter((d) => d.id !== PRIMARY_ADMIN_UID && !['super_admin', 'admin'].includes(d.data().role));
  await commitChunks(legacy.map((d) => (b) => b.update(d.ref, {
    role: ROLE.ADMIN, status: d.data().active === false ? STATUS.SUSPENDED : STATUS.ACTIVE, isPrimary: false })));
  report.legacyAdmins = legacy.length;

  await deps.db.collection('audit_logs').add(buildAudit(deps, {
    actor: caller, action: 'system.migration', category: 'system',
    entity: { type: 'system', title: 'Data migration' },
    summary: `Migration: ${report.statusBackfilled} status, ${report.relationsLinked} links, ${report.settingsCopied.length} settings, ${report.legacyAdmins} legacy admin(s)`, ctx }));
  return { ok: true, report };
}
