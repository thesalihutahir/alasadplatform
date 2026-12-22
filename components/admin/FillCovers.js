"use client";

import { useEffect, useState } from 'react';
import { doc } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { db } from '@/lib/firebase';
import { updateDoc } from '@/lib/adminWrites';
import { adminPost } from '@/lib/adminApi';
import { uploadFile } from '@/lib/adminUpload';
import { pictureFromUrl } from '@/lib/videoCover';

export const hasCover = (url) => !!url && url !== '/fallback.webp';
const tried = new Set(); // one try for each video until the page is reloaded
let working = false;

/** Gives uploaded videos that have no cover one from the video itself, one at a time, while the list is open. */
export default function FillCovers({ col, items }) {
    const [left, setLeft] = useState(0);
    useEffect(() => {
        const todo = items.filter((i) => i.videoFile?.key && !hasCover(i.thumbnail) && !tried.has(i.id));
        if (!todo.length || working) return;
        working = true;
        (async () => {
            for (const [n, item] of todo.entries()) {
                tried.add(item.id);
                setLeft(todo.length - n);
                try {
                    const { url } = await adminPost('/api/admin/video-upload', { action: 'preview', key: item.videoFile.key });
                    const picture = await pictureFromUrl(url);
                    if (picture) await updateDoc(doc(db, col, item.id), { thumbnail: await uploadFile(picture, 'video_thumbnails'), thumbnailFromVideo: true });
                } catch (e) { console.warn('No cover could be taken from the video:', item.id, e); }
            }
            working = false;
            setLeft(0);
        })();
    }, [col, items]);
    return left ? <p role="status" className="flex items-center gap-2 px-1 text-[12.5px] text-gray-500"><Loader2 className="h-4 w-4 animate-spin text-[#d17600]" aria-hidden="true" /> Taking covers from {left === 1 ? '1 video' : `${left} videos`}</p> : null;
}
