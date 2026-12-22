import crypto from 'crypto';
import { ApiError } from './errors';
import { missingR2Settings, isVideoKey, MAX_VIDEO_BYTES, PART_SIZE } from '../r2';

const partCount = (size) => Math.ceil(size / PART_SIZE);

function videoStore(deps) {
  if (!deps.videos) throw new ApiError(503, 'videos_not_configured', `Video storage is not set up yet. Missing in the website's settings: ${missingR2Settings().join(', ')}.`);
  return deps.videos;
}
function checkSize(size) {
  if (!Number.isInteger(size) || size <= 0) throw new ApiError(400, 'bad_size', 'That file is empty.');
  if (size > MAX_VIDEO_BYTES) throw new ApiError(400, 'too_large', 'That video is larger than 4 GB. Please split it into parts.');
}
function checkUpload({ key, uploadId }) {
  if (!isVideoKey(key) || typeof uploadId !== 'string' || !uploadId || uploadId.length > 2048) throw new ApiError(400, 'bad_upload', 'Invalid upload.');
}
/** R2 forgets unfinished uploads after 7 days: tell the browser to start again. */
async function gone(promise) {
  try { return await promise; }
  catch (e) {
    if (e?.code === 'NoSuchUpload' || e?.status === 404) throw new ApiError(410, 'upload_expired', 'This upload has expired. Please start it again.');
    throw e;
  }
}

/** Large files go straight from the browser to R2 in 8 MB parts; only signed links pass through our server. */
export async function videoUpload(deps, body = {}) {
  const store = videoStore(deps);
  switch (body.action) {
    case 'start': {
      checkSize(body.size);
      const key = `videos/${deps.now().getTime()}-${crypto.randomBytes(8).toString('hex')}.mp4`;
      return { ok: true, key, uploadId: await store.startUpload(key), partSize: PART_SIZE };
    }
    // Links for the parts still missing. Also how an interrupted upload continues.
    case 'resume': {
      checkUpload(body); checkSize(body.size);
      const have = await gone(store.listParts(body.key, body.uploadId));
      const done = new Set(have.map((p) => p.number));
      const parts = [];
      for (let n = 1; n <= partCount(body.size); n += 1) {
        if (!done.has(n)) parts.push({ number: n, url: await store.signPart(body.key, body.uploadId, n) });
      }
      return { ok: true, partSize: PART_SIZE, done: [...done], parts };
    }
    case 'complete': {
      checkUpload(body); checkSize(body.size);
      const parts = (await gone(store.listParts(body.key, body.uploadId))).sort((a, b) => a.number - b.number);
      const total = parts.reduce((s, p) => s + p.size, 0);
      if (parts.length !== partCount(body.size) || total !== body.size) throw new ApiError(409, 'incomplete', 'Part of the video has not arrived yet.');
      await gone(store.completeUpload(body.key, body.uploadId, parts));
      return { ok: true, key: body.key, size: total };
    }
    case 'abort': {
      checkUpload(body);
      try { await store.abortUpload(body.key, body.uploadId); } catch { /* already gone */ }
      return { ok: true };
    }
    // Lets an admin watch a file that is not public yet (new, draft or scheduled).
    case 'preview': {
      if (!isVideoKey(body.key)) throw new ApiError(400, 'bad_key', 'Invalid video.');
      return { ok: true, url: await store.signGet(body.key) };
    }
    default: throw new ApiError(400, 'bad_action', 'Unknown action.');
  }
}
