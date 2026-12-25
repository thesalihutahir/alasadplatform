// Server-only access to the private Cloudflare R2 bucket that holds uploaded videos.
// The bucket is never public: browsers and apps receive short-lived signed links instead
// (see app/api/video), so no custom domain or DNS change is needed.
import { AwsClient } from 'aws4fetch';

export const VIDEO_KEY_RE = /^videos\/\d{13}-[a-f0-9]{16}\.mp4$/;
export const isVideoKey = (v) => typeof v === 'string' && VIDEO_KEY_RE.test(v);

export const PART_SIZE = 8 * 1024 * 1024; // R2 needs equal parts (min 5 MiB); small enough to retry on a weak connection
export const MAX_VIDEO_BYTES = 4 * 1024 * 1024 * 1024;

const unxml = (s = '') => s.replace(/&quot;|&#34;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`)); return m ? unxml(m[1]) : ''; };
const blocks = (xml, name) => [...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => m[1]);

export class R2Error extends Error {
  constructor(status, code) { super(`R2 ${status} ${code}`); this.name = 'R2Error'; this.status = status; this.code = code; }
}

export function createR2({ endpoint, bucket, accessKeyId, secretAccessKey }) {
  const aws = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto', retries: 3 });
  const urlOf = (key, params = {}) => {
    const u = new URL(`${endpoint}/${bucket}${key ? `/${key}` : ''}`);
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, String(v)));
    return u.toString();
  };
  const call = async (method, key, params, init = {}) => {
    const res = await aws.fetch(urlOf(key, params), { method, ...init });
    const text = await res.text();
    // CompleteMultipartUpload can answer 200 with an error inside the body.
    if (!res.ok || /<Error>/.test(text)) throw new R2Error(res.ok ? 500 : res.status, tag(text, 'Code') || 'Unknown');
    return text;
  };
  const presign = async (method, key, params, expires) => {
    const signed = await aws.sign(urlOf(key, { ...params, 'X-Amz-Expires': expires }), { method, aws: { signQuery: true } });
    return signed.url;
  };

  return {
    async startUpload(key) {
      const xml = await call('POST', key, { uploads: '' }, { headers: { 'Content-Type': 'video/mp4' } });
      return tag(xml, 'UploadId');
    },
    signPart: (key, uploadId, partNumber, expires = 12 * 3600) => presign('PUT', key, { partNumber, uploadId }, expires),
    async listParts(key, uploadId) {
      const parts = [];
      let marker = '';
      do {
        const xml = await call('GET', key, { uploadId, ...(marker ? { 'part-number-marker': marker } : {}) });
        blocks(xml, 'Part').forEach((p) => parts.push({ number: Number(tag(p, 'PartNumber')), size: Number(tag(p, 'Size')), etag: tag(p, 'ETag') }));
        marker = tag(xml, 'IsTruncated') === 'true' ? tag(xml, 'NextPartNumberMarker') : '';
      } while (marker);
      return parts;
    },
    async completeUpload(key, uploadId, parts) {
      const body = `<CompleteMultipartUpload>${parts.map((p) => `<Part><PartNumber>${p.number}</PartNumber><ETag>${p.etag.replace(/"/g, '&quot;')}</ETag></Part>`).join('')}</CompleteMultipartUpload>`;
      await call('POST', key, { uploadId }, { body, headers: { 'Content-Type': 'application/xml' } });
    },
    abortUpload: (key, uploadId) => call('DELETE', key, { uploadId }),
    signGet: (key, { expires = 12 * 3600, fileName } = {}) => presign('GET', key,
      fileName ? { 'response-content-disposition': contentDisposition(fileName) } : {}, expires),
    remove: (key) => call('DELETE', key),
    /** One small object in a single request (backups); body is a string or bytes. */
    put: (key, body, contentType = 'application/octet-stream') => call('PUT', key, {}, { body, headers: { 'Content-Type': contentType } }),
    async list(prefix = 'videos/') {
      const files = [];
      let token = '';
      do {
        const xml = await call('GET', '', { 'list-type': 2, prefix, ...(token ? { 'continuation-token': token } : {}) });
        blocks(xml, 'Contents').forEach((c) => files.push({ key: tag(c, 'Key'), size: Number(tag(c, 'Size')), created: Date.parse(tag(c, 'LastModified')) || 0 }));
        token = tag(xml, 'IsTruncated') === 'true' ? tag(xml, 'NextContinuationToken') : '';
      } while (token);
      return files;
    },
  };
}

/** Download header for a title in any script (incl. Arabic), with an ASCII fallback. */
export function contentDisposition(title) {
  const clean = String(title || '').normalize('NFC').replace(/[\u0000-\u001F\u007F"\\/:*?<>|;%]/g, '').replace(/\s+/g, ' ').slice(0, 100).trim() || 'video';
  const ascii = clean.replace(/[^\x20-\x7E]/g, '').trim() || 'video';
  const encoded = encodeURIComponent(`${clean}.mp4`).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${ascii}.mp4"; filename*=UTF-8''${encoded}`;
}

/** Names (never values) of the R2 settings still missing from the hosting, so an admin can see what to add. */
export function missingR2Settings(env = process.env) {
  return ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY']
    .filter((name) => !env[name]?.trim() && !(name === 'R2_ACCOUNT_ID' && env.R2_ENDPOINT));
}

/** The configured bucket, or null when the R2 settings have not been added to the hosting yet. */
export function r2FromEnv(env = process.env) {
  if (missingR2Settings(env).length) return null;
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET = 'aef-videos', R2_ENDPOINT } = env;
  return createR2({
    endpoint: (R2_ENDPOINT || `https://${R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`).replace(/\/$/, ''),
    bucket: R2_BUCKET.trim(), accessKeyId: R2_ACCESS_KEY_ID.trim(), secretAccessKey: R2_SECRET_ACCESS_KEY.trim(),
  });
}
