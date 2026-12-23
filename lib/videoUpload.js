"use client";
// Uploading a video, in two steps that both survive interruptions:
//  1. prepareVideo: makes the file smaller in this browser (H.264 MP4, mono speech audio), adds the
//     foundation's imprint to the picture when asked, and keeps the
//     result in the browser's private storage, so a long recording is never held in memory.
//  2. uploadVideo: sends it to Cloudflare R2 in 8 MB parts. Lost connections are retried until they come
//     back. If the page was closed, choosing the same file again continues with the missing parts.
import { adminPost } from '@/lib/adminApi';
import { pictureFrom, videoEvent } from '@/lib/videoCover';
import { drawImprint } from '@/lib/imprint';

export const VIDEO_QUALITIES = {
    small: { label: 'Smaller file', hint: '480p, about 300 MB per hour', side: 480, bitrate: 600_000 },
    clear: { label: 'Clearer picture', hint: '720p, about 600 MB per hour', side: 720, bitrate: 1_270_000 },
};
const AUDIO_BITRATE = 64_000;
const RECORD = 'aef:video-upload';
const DAY = 24 * 60 * 60 * 1000;
const API = '/api/admin/video-upload';

export const fmtSize = (b) => (b >= 1073741824 ? `${(b / 1073741824).toFixed(1)} GB` : b >= 1048576 ? `${Math.round(b / 1048576)} MB` : `${Math.max(1, Math.round((b || 0) / 1024))} KB`);
export const fmtDuration = (s) => {
    const t = Math.round(s || 0); const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60);
    return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(t % 60).padStart(2, '0')}`;
};
const cancelled = () => new DOMException('Cancelled', 'AbortError');
const wait = (ms, signal) => new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(cancelled()); return; }
    const stop = () => { clearTimeout(id); reject(cancelled()); };
    const id = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve(); }, ms);
    signal?.addEventListener('abort', stop, { once: true });
});

// ---- what we remember about the last upload ----------------------------------
const readRecord = () => { try { return JSON.parse(localStorage.getItem(RECORD) || 'null'); } catch { return null; } };
const saveRecord = (r) => { try { localStorage.setItem(RECORD, JSON.stringify(r)); } catch { /* private mode: no resume */ } };
const identity = (file) => [file.name, file.size, file.lastModified].join('|');
const fingerprint = (file, quality, imprint) => [identity(file), quality, ...(imprint ? ['imprint'] : [])].join('|');
/** The choices made for this file if its upload was interrupted, so it continues the same way. */
export function interruptedChoices(file) {
    const r = readRecord();
    if (!r?.prepared || r.done || !r.fp?.startsWith(`${identity(file)}|`)) return null;
    const [quality, imprint] = r.fp.slice(identity(file).length + 1).split('|');
    return VIDEO_QUALITIES[quality] ? { quality, imprint: imprint === 'imprint' } : null;
}
const folder = async () => { try { return await navigator.storage.getDirectory(); } catch { return null; } };
const removeStored = async (name) => { if (name) { try { await (await folder())?.removeEntry(name); } catch { /* not there */ } } };

/** Forget the last upload. Call after its video has been saved, so the same file is never attached twice. */
export async function clearUploadRecord() {
    const r = readRecord();
    try { localStorage.removeItem(RECORD); } catch { /* ignore */ }
    await removeStored(r?.stored);
}

// ---- step 1: make it smaller ----------------------------------------------------
async function convert(mb, input, { quality, width, height, frameRate, audioCodec, imprint, onProgress, signal, stored }) {
    const { Output, Conversion, Mp4OutputFormat, StreamTarget, BufferTarget, Quality, canEncodeAudio } = mb;
    let handle = null;
    let target;
    try {
        handle = await (await folder()).getFileHandle(stored, { create: true });
        target = new StreamTarget(await handle.createWritable(), { chunked: true });
    } catch { handle = null; target = new BufferTarget(); } // older browsers: keep it in memory
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: handle ? false : 'in-memory' }), target });
    const canAac = await canEncodeAudio('aac', { numberOfChannels: 1, sampleRate: 44100, bitrate: AUDIO_BITRATE });
    let process;
    if (imprint) {
        const art = await drawImprint(document.createElement('canvas'), width, height);
        const frame = document.createElement('canvas'); frame.width = width; frame.height = height;
        const ctx = frame.getContext('2d', { alpha: false });
        process = (sample) => { sample.draw(ctx, 0, 0, width, height); ctx.drawImage(art, 0, 0); return frame; };
    }
    const conversion = await Conversion.init({
        input, output,
        video: { codec: 'avc', width, height, fit: 'contain', frameRate, quality: new Quality({ bitrate: quality.bitrate }), keyFrameInterval: 4, allowTransformationMetadata: false, forceTranscode: true, ...(process && { process, processedWidth: width, processedHeight: height }) },
        audio: canAac ? { codec: 'aac', quality: new Quality({ bitrate: AUDIO_BITRATE }), numberOfChannels: 1, sampleRate: 44100 } : {},
    });
    const lost = conversion.discardedTracks.some((d) => d.track.type === 'video' || d.track.type === 'audio');
    if (!conversion.isValid || lost || (!canAac && audioCodec && audioCodec !== 'aac')) {
        await conversion.cancel().catch(() => {});
        throw new Error('unsupported');
    }
    conversion.onProgress = (p) => onProgress?.(p);
    const stop = () => conversion.cancel();
    signal?.addEventListener('abort', stop, { once: true });
    try { await conversion.execute(); }
    catch (e) { if (signal?.aborted) throw cancelled(); throw e; }
    finally { signal?.removeEventListener('abort', stop); }
    return handle ? handle.getFile() : new Blob([target.buffer], { type: 'video/mp4' });
}

/** Plays the finished file in this browser: proves it works, measures it, and takes a picture for the cover. */
async function inspect(blob) {
    const url = URL.createObjectURL(blob);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    try {
        const ready = videoEvent(v, 'loadeddata', 30000); v.src = url; await ready;
        const info = { duration: Number.isFinite(v.duration) ? Math.round(v.duration) : 0, width: v.videoWidth, height: v.videoHeight };
        if (!info.width) throw new Error('unplayable');
        let picture = null;
        try {
            picture = await pictureFrom(v);
        } catch { /* the cover can be added by hand */ }
        return { ...info, picture };
    } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
}

/** Returns { blob, before, after, duration, width, height, picture }. Throws an Error with a plain message. */
export async function prepareVideo(file, qualityId, { imprint = false, onProgress, signal } = {}) {
    const quality = VIDEO_QUALITIES[qualityId];
    const fp = fingerprint(file, qualityId, imprint);
    const last = readRecord();

    // Same file as last time and already made smaller: use that copy.
    if (last?.fp === fp && last.prepared) {
        try {
            const blob = last.stored ? await (await (await folder()).getFileHandle(last.stored)).getFile() : file;
            if (blob.size === last.size) return { blob, before: file.size, after: blob.size, ...(await inspect(blob)) };
        } catch { /* gone: prepare again */ }
    }
    if (last?.key && last.uploadId && !last.done) adminPost(API, { action: 'abort', key: last.key, uploadId: last.uploadId }).catch(() => {});
    await clearUploadRecord();

    const stored = `aef-video-${Date.now()}.mp4`;
    let blob = null;
    let usable = false; // can the original be uploaded as it is?
    try {
        const mb = await import('mediabunny');
        const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) });
        const track = await input.getPrimaryVideoTrack();
        if (!track) throw new Error('That file has no video in it. Please choose a video file.');
        const audio = await input.getPrimaryAudioTrack();
        const audioCodec = audio ? await audio.getCodec() : null;
        const [w, h, duration, codec, stats] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight(), input.computeDuration(), track.getCodec(), track.computePacketStats(200)]);
        usable = file.type === 'video/mp4' && codec === 'avc' && (!audioCodec || audioCodec === 'aac');
        const scale = Math.min(1, quality.side / Math.min(w, h));
        const even = (n) => Math.max(2, Math.round((n * scale) / 2) * 2);
        const small = (file.size * 8) / duration <= (quality.bitrate + AUDIO_BITRATE) * 1.25;
        if (imprint || !(usable && small)) {
            blob = await convert(mb, input, {
                quality, imprint, width: even(w), height: even(h), frameRate: stats.averagePacketRate > 31 ? 30 : undefined, audioCodec, onProgress, signal, stored,
            });
            if (!imprint && usable && blob.size >= file.size * 0.9) { blob = null; } // not worth it
        }
    } catch (e) {
        if (signal?.aborted) { await removeStored(stored); throw cancelled(); }
        if (/^That file/.test(e?.message)) throw e;
        console.warn('Video could not be made smaller:', e);
        blob = null;
        if (!usable || imprint) { // never upload it without the imprint that was asked for
            await removeStored(stored);
            throw new Error(e?.name === 'QuotaExceededError'
                ? 'There is not enough free space on this device to prepare the video. Free some space and try again.'
                : usable ? 'The imprint could not be added on this device. Turn it off to upload the video as it is, or try again with an up-to-date Chrome, on an Android phone or a computer.'
                : 'This browser cannot convert that video. Please try again with an up-to-date Chrome, on an Android phone or a computer.');
        }
    }
    if (!blob) await removeStored(stored);
    const out = blob || file;
    let info;
    try { info = await inspect(out); }
    catch { await removeStored(stored); throw new Error('That video cannot be played, so it was not uploaded. Please try another copy of it.'); }
    saveRecord({ fp, at: Date.now(), prepared: true, stored: blob && blob instanceof File ? stored : null, size: out.size });
    return { blob: out, before: file.size, after: out.size, ...info };
}

// ---- step 2: upload ---------------------------------------------------------------
/** Our API, retried while the connection is down. */
async function api(body, { signal, onWaiting }) {
    for (let n = 0; ; n += 1) {
        if (signal?.aborted) throw cancelled();
        try { const r = await adminPost(API, body); onWaiting?.(false); return r; }
        catch (e) {
            const temporary = !e.status || (e.status >= 500 && e.code !== 'videos_not_configured' && n < 5);
            if (!temporary) throw e;
            onWaiting?.(true);
            await wait(Math.min(15000, 1000 * 2 ** n), signal);
        }
    }
}

/** One part. Gives up when nothing has moved for a minute, so a dead connection is noticed. */
function putPart(url, blob, { signal, onBytes }) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        let timer;
        const alive = () => { clearTimeout(timer); timer = setTimeout(() => xhr.abort(), 60000); };
        const finish = (fn, v) => { clearTimeout(timer); signal?.removeEventListener('abort', stop); fn(v); };
        const stop = () => xhr.abort();
        const lost = () => finish(reject, signal?.aborted ? cancelled() : Object.assign(new Error('network'), { status: 0 }));
        xhr.open('PUT', url);
        xhr.upload.onprogress = (e) => { alive(); onBytes(e.loaded); };
        xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? finish(resolve) : finish(reject, Object.assign(new Error(`part ${xhr.status}`), { status: xhr.status })));
        xhr.onerror = lost; xhr.onabort = lost;
        signal?.addEventListener('abort', stop, { once: true });
        alive();
        xhr.send(blob);
    });
}

/** Resolves to { key, size }. onProgress receives bytes sent; onWaiting(true) while offline. */
export async function uploadVideo(blob, { onProgress, onWaiting, signal } = {}) {
    const opts = { signal, onWaiting };
    let rec = readRecord() || {};
    if (rec.done && rec.size === blob.size && Date.now() - rec.at < DAY) return { key: rec.key, size: rec.size };
    const remember = (patch) => { rec = { ...rec, ...patch, at: Date.now() }; saveRecord(rec); };
    const begin = async () => {
        const s = await api({ action: 'start', size: blob.size }, opts);
        remember({ key: s.key, uploadId: s.uploadId, size: blob.size, done: false });
    };
    if (!rec.uploadId || rec.done || rec.size !== blob.size) await begin();

    for (let round = 0; ; round += 1) {
        const ids = { key: rec.key, uploadId: rec.uploadId, size: blob.size };
        let plan;
        try { plan = await api({ action: 'resume', ...ids }, opts); }
        catch (e) { if (e.code !== 'upload_expired' || round > 5) throw e; await begin(); continue; }

        const sizeOf = (n) => Math.min(plan.partSize, blob.size - (n - 1) * plan.partSize);
        const sent = new Map(plan.done.map((n) => [n, sizeOf(n)]));
        const report = () => onProgress?.([...sent.values()].reduce((a, b) => a + b, 0));
        report();

        const queue = [...plan.parts];
        const batch = new AbortController(); // one worker failing for good stops the others
        const stopBatch = () => batch.abort();
        signal?.addEventListener('abort', stopBatch, { once: true });
        let refused = null;
        const worker = async () => {
            while (queue.length) {
                const part = queue.shift();
                const start = (part.number - 1) * plan.partSize;
                for (let n = 0; ; n += 1) {
                    try {
                        await putPart(part.url, blob.slice(start, start + plan.partSize), { signal: batch.signal, onBytes: (b) => { sent.set(part.number, Math.min(b, sizeOf(part.number))); onWaiting?.(false); report(); } });
                        sent.set(part.number, sizeOf(part.number)); onWaiting?.(false); report();
                        break;
                    } catch (e) {
                        sent.delete(part.number); report();
                        if (batch.signal.aborted) throw cancelled();
                        if (e.status && e.status !== 429 && e.status < 500) { refused = e; batch.abort(); throw e; } // link expired or upload gone: ask for new links
                        onWaiting?.(true);
                        await wait(Math.min(15000, 1000 * 2 ** n), batch.signal);
                    }
                }
            }
        };
        const results = await Promise.allSettled([worker(), worker(), worker()]);
        signal?.removeEventListener('abort', stopBatch);
        if (signal?.aborted) throw cancelled();
        const failed = results.find((r) => r.status === 'rejected');
        if (failed && round >= 5) throw new Error('The upload was refused. Please try again later.');
        if (refused || failed) continue;

        try {
            const done = await api({ action: 'complete', ...ids }, opts);
            remember({ done: true, uploadId: null });
            return { key: done.key, size: done.size };
        } catch (e) { if (!['incomplete', 'upload_expired'].includes(e.code) || round >= 5) throw e; }
    }
}

/** Stop for good and delete the parts already sent. */
export async function discardUpload() {
    const r = readRecord();
    if (r?.key && r.uploadId && !r.done) adminPost(API, { action: 'abort', key: r.key, uploadId: r.uploadId }).catch(() => {});
    await clearUploadRecord();
}
