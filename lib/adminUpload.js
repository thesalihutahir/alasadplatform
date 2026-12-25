"use client";
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import { toJpeg } from '@/lib/imageJpeg';

// Accepted when choosing a picture; every picture is converted to JPG before upload (see lib/imageJpeg.js)
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/bmp', 'image/heic', 'image/heif'];
export const AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/flac'];

/** Make a file name safe for Storage paths: ASCII letters/digits only, keeps the extension. */
export function safeFileName(name = 'file') {
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) : '';
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'file';
  return ext ? `${base}.${ext}` : base;
}

/** Returns an error message, or '' when the file is acceptable. */
export function checkFile(file, { types, maxMB }) {
  if (!file) return 'Choose a file first.';
  if (types && !types.includes(file.type)) return `That file type is not supported (${file.type || 'unknown'}).`;
  if (maxMB && file.size > maxMB * 1024 * 1024) {
    return `That file is ${(file.size / 1048576).toFixed(1)} MB. The limit is ${maxMB} MB.`;
  }
  return '';
}

/** Upload with progress. Resolves to the download URL. asIs: keep the file unchanged (pictures with a removed background). */
export async function uploadFile(original, folder, { onProgress, metadata, asIs } = {}) {
  const file = asIs ? original : await toJpeg(original); // pictures become lightweight JPGs; other files are unchanged
  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(ref(storage, `${folder}/${Date.now()}_${safeFileName(file.name)}`), file, metadata);
    task.on('state_changed',
      (s) => onProgress && onProgress((s.bytesTransferred / s.totalBytes) * 100),
      reject,
      async () => { try { resolve(await getDownloadURL(task.snapshot.ref)); } catch (e) { reject(e); } });
  });
}
