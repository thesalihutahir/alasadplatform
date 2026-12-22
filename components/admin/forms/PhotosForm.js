"use client";

import { useRef, useState } from 'react';
import Image from 'next/image';
import { collection } from 'firebase/firestore';
import { Check, Images, Loader2, FolderOpen, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { addDoc } from '@/lib/adminWrites';
import { useModal } from '@/context/ModalContext';
import { uploadFile, checkFile, IMAGE_TYPES } from '@/lib/adminUpload';
import PublishPanel, { publishFields } from '@/components/admin/PublishPanel';
import { EditorShell, Section, TextField, SelectField, CoverField, NotifyField, DropZone, useForm, useItems, useSaver, useNotify, usePub, useFileUrl, useCoverPreview, pick, saveCover } from '@/components/admin/editor';
import { fmtDate } from '@/components/admin/kit';

const STREAM = 'uncategorized';
const useAlbums = () => {
    const [albums] = useItems('gallery_albums');
    return { options: [{ value: STREAM, label: 'No album' }, ...albums.map((a) => ({ value: a.id, label: a.title }))], titleOf: (id) => albums.find((a) => a.id === id)?.title || 'Stream' };
};

function Thumb({ file, state, onRemove }) {
    const url = useFileUrl(file);
    return (
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-[#F8F6F2]">
            {url && <Image src={url} alt={file.name} fill sizes="160px" unoptimized className="object-cover" />}
            {state ? <span className="absolute inset-0 flex items-center justify-center bg-[#432e16]/45 text-white">{state === 'done' ? <Check className="h-6 w-6" /> : <Loader2 className="h-6 w-6 animate-spin" />}</span>
                : <button type="button" onClick={onRemove} aria-label={`Remove ${file.name}`} className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-gray-600 shadow hover:text-red-600"><X className="h-4 w-4" /></button>}
        </div>
    );
}

/** Upload several photos at once. */
export function NewPhotosForm({ onAgain }) {
    const { showError } = useModal();
    const saver = useSaver({ col: 'gallery_photos', back: '/admin/gallery', noun: 'Photos', onAgain });
    const albums = useAlbums();
    const [photos, setPhotos] = useState([]); // [{ key, file }]
    const [states, setStates] = useState({});
    const [album, setAlbum] = useState(STREAM);
    const [alt, setAlt] = useState('');
    const [pub, setPub] = usePub();
    const done = useRef({}); // key -> { id, url }: a second try only sends what is left
    const albumName = album === STREAM ? '' : albums.titleOf(album);
    const notify = useNotify({ kind: 'gallery_photos', title: albumName || 'Al-Asad gallery', body: alt || 'New photos have been added to the gallery.', on: false });
    const first = useFileUrl(photos[0]?.file);

    const add = (files) => {
        const problems = files.map((f) => checkFile(f, { types: IMAGE_TYPES, maxMB: 15 }));
        const skipped = problems.filter(Boolean).length;
        if (skipped) showError({ title: `${skipped} ${skipped === 1 ? 'file was' : 'files were'} left out`, message: problems.find(Boolean) });
        setPhotos((p) => [...p, ...files.filter((_, i) => !problems[i]).map((file) => ({ key: `${file.name}|${file.size}|${file.lastModified}`, file }))].filter((x, i, all) => all.findIndex((y) => y.key === x.key) === i));
    };

    const build = async (onProgress, chosen, wantsPush) => {
        const queue = photos.filter((p) => !done.current[p.key]);
        const sendOne = async ({ key, file }) => {
            setStates((s) => ({ ...s, [key]: 'busy' }));
            try {
                const url = await uploadFile(file, 'gallery');
                const isFirst = key === photos[0].key;
                const { id } = await addDoc(collection(db, 'gallery_photos'), {
                    url, name: file.name, albumId: album, albumTitle: albums.titleOf(album), alt: alt.trim(), ...publishFields(chosen),
                    // One notification for the whole batch, carried by its first photo.
                    notifyOnPublish: isFirst && wantsPush && chosen.status === 'Scheduled' ? { title: notify.title, body: notify.body, image: url } : null,
                });
                done.current[key] = { id, url };
                setStates((s) => ({ ...s, [key]: 'done' }));
                onProgress((Object.keys(done.current).length / photos.length) * 100);
            } catch (e) { setStates((s) => ({ ...s, [key]: '' })); throw e; }
        };
        const results = [];
        const worker = async () => { while (queue.length) results.push(await sendOne(queue.shift()).then(() => null, (e) => e)); };
        await Promise.all([worker(), worker(), worker()]);
        const failed = results.filter(Boolean);
        if (failed.length) throw new Error(`${failed.length} of ${photos.length} photos did not upload.`);
        const { id, url } = done.current[photos[0].key];
        return { data: {}, id, image: url };
    };

    return (
        <EditorShell title="New photos" subtitle="Add photos to the gallery" saver={saver} pub={pub} notify={notify} watch={[photos.map((p) => p.key), alt, album]}
            need={[['photos', 'at least one photo', !photos.length]]}
            onSave={(p) => saver.save({ pub: p, notify, build: (progress) => build(progress, p, notify.on) })}
            side={<>
                <Section title="Album" icon={FolderOpen}>
                    <SelectField id="album" label="Put them in" value={album} onChange={setAlbum} options={albums.options} />
                    <TextField id="alt" label="Describe these photos" note="(optional)" max={140} value={alt} onChange={setAlt} placeholder="Students at the graduation ceremony" hint="Read aloud to people who cannot see them. Used for every photo here." />
                </Section>
                <PublishPanel value={pub} onChange={setPub} />
                <NotifyField value={notify} status={pub.status} image={first} />
            </>}>
            <Section title={photos.length ? `Photos (${photos.length})` : 'Photos'} icon={Images}>
                <DropZone id="photos" multiple icon={Images} title={photos.length ? 'Add more photos' : 'Choose photos'} hint="You can pick many at once" accept="image/*" compact={!!photos.length} onFiles={add} />
                {photos.length > 0 && <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">{photos.map((p) => <Thumb key={p.key} file={p.file} state={states[p.key]} onRemove={() => setPhotos((all) => all.filter((x) => x !== p))} />)}</div>}
            </Section>
        </EditorShell>
    );
}

/** One photo: caption, album, description, or another picture. */
export default function PhotoForm({ item }) {
    const saver = useSaver({ col: 'gallery_photos', item, back: '/admin/gallery', noun: 'Photo' });
    const albums = useAlbums();
    const [form, set] = useForm(pick(item, { name: '', alt: '', albumId: STREAM }));
    const [picture, setPicture] = useState({ url: item.url || '', file: null });
    const [pub, setPub] = usePub(item);
    const notify = useNotify({ kind: 'gallery_photos', title: form.name, body: form.alt, item, on: false });
    const shown = useCoverPreview(picture);
    const build = async () => {
        const url = await saveCover(picture, 'gallery');
        // Keep the saved album name if the album list has not loaded.
        const albumTitle = form.albumId === item.albumId ? item.albumTitle || albums.titleOf(form.albumId) : albums.titleOf(form.albumId);
        return { data: { ...form, name: form.name.trim(), alt: form.alt.trim(), albumTitle, url }, image: url };
    };
    return (
        <EditorShell title="Edit photo" subtitle={form.name} saver={saver} pub={pub} notify={notify} watch={[form, picture, pub]}
            need={[['name', 'a caption', !form.name.trim()], ['picture', 'a photo', !picture.file && !picture.url]]}
            onSave={(p) => saver.save({ pub: p, notify, build })}
            side={<><PublishPanel value={pub} onChange={setPub} /><NotifyField value={notify} status={pub.status} image={shown} /></>}>
            <Section title="Photo" hint={item.createdAt ? `Uploaded on ${fmtDate(item.createdAt)}` : ''} icon={Images}>
                <CoverField id="picture" required value={picture} onChange={setPicture} />
                <TextField id="name" label="Caption" required max={300} value={form.name} onChange={set('name')} />
                <TextField id="alt" label="Describe the photo" note="(optional)" max={140} value={form.alt} onChange={set('alt')} placeholder="What does it show?" hint="Read aloud to people who cannot see it." />
                <SelectField id="album" label="Album" value={form.albumId} onChange={set('albumId')} options={albums.options} />
            </Section>
        </EditorShell>
    );
}
