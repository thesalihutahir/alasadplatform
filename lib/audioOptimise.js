"use client";
// Lectures and podcasts are speech, so they are stored as mono audio at 64 kbps:
// about half the size of a usual 128 kbps MP3 (a quarter of a 128 kbps stereo WAV-derived file)
// and sounding the same for the spoken word. Same rule as the Admin app.
// - AAC in .m4a when the browser can encode it (Chrome, Edge, Safari), otherwise MP3 at the same settings.
// - Files already at or below ~72 kbps are uploaded as they are.
// - If anything fails, the original file is used, so an upload is never blocked.

export const AUDIO_BITRATE = 64000;
export const AUDIO_SKIP_BELOW = 72000; // bits per second

function renamed(name, ext) {
    const dot = name.lastIndexOf('.');
    return `${dot > 0 ? name.slice(0, dot) : name || 'audio'}.${ext}`;
}

/**
 * Returns { file, optimised, before, after }.
 * onProgress receives 0..1 while converting.
 */
export async function optimiseAudio(file, { onProgress } = {}) {
    const unchanged = { file, optimised: false, before: file?.size || 0, after: file?.size || 0 };
    if (!file || !file.type?.startsWith('audio/') || typeof window === 'undefined') return unchanged;
    try {
        const mb = await import('mediabunny');
        const { Input, Output, Conversion, ALL_FORMATS, BlobSource, BufferTarget, Mp4OutputFormat, Mp3OutputFormat, Quality, canEncodeAudio } = mb;

        const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
        const duration = await input.computeDuration();
        if (!duration || !Number.isFinite(duration)) return unchanged;
        const bitrate = (file.size * 8) / duration;
        if (bitrate <= AUDIO_SKIP_BELOW) return unchanged;

        const quality = new Quality({ bitrate: AUDIO_BITRATE });
        const sampleRate = 44100;
        let codec = 'aac';
        let format = new Mp4OutputFormat({ fastStart: 'in-memory' });
        let ext = 'm4a';
        let type = 'audio/mp4';
        if (!(await canEncodeAudio('aac', { numberOfChannels: 1, sampleRate, bitrate: AUDIO_BITRATE }))) {
            codec = 'mp3';
            format = new Mp3OutputFormat();
            ext = 'mp3';
            type = 'audio/mpeg';
            if (!(await canEncodeAudio('mp3', { numberOfChannels: 1, sampleRate, bitrate: AUDIO_BITRATE }))) {
                const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder');
                registerMp3Encoder();
            }
        }

        const output = new Output({ format, target: new BufferTarget() });
        const conversion = await Conversion.init({
            input,
            output,
            video: { discard: true }, // cover art inside the file is not needed
            audio: { codec, quality, numberOfChannels: 1, sampleRate, forceTranscode: true },
        });
        if (!conversion.isValid) return unchanged;
        if (onProgress) conversion.onProgress = (p) => onProgress(p);
        await conversion.execute();

        const buf = output.target.buffer;
        if (!buf || buf.byteLength >= file.size * 0.9) return unchanged; // not worth it
        const out = new File([buf], renamed(file.name, ext), { type, lastModified: Date.now() });
        return { file: out, optimised: true, before: file.size, after: out.size };
    } catch (e) {
        console.warn('Audio optimisation skipped:', e);
        return unchanged;
    }
}

/** Same as optimiseAudio, with a small "Optimising audio… 40%" notice at the bottom of the screen. */
export async function optimiseAudioWithNotice(file) {
    const el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:#432e16;color:#fff;padding:10px 18px;border-radius:999px;font:600 13px Lato,sans-serif;box-shadow:0 10px 30px -10px rgba(0,0,0,.5)';
    el.textContent = 'Optimising audio to save storage…';
    document.body.appendChild(el);
    try {
        const res = await optimiseAudio(file, { onProgress: (p) => { el.textContent = `Optimising audio to save storage… ${Math.round(p * 100)}%`; } });
        if (res.optimised) {
            el.textContent = `Audio optimised: ${(res.before / 1048576).toFixed(1)} MB → ${(res.after / 1048576).toFixed(1)} MB`;
            await new Promise((r) => setTimeout(r, 2200));
        }
        return res;
    } finally {
        el.remove();
    }
}
