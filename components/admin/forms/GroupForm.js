"use client";

import { useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { FileText, FolderOpen, Image as ImageIcon, Mic } from 'lucide-react';
import { db } from '@/lib/firebase';
import { getDocs } from '@/lib/adminReads';
import { writeBatch } from '@/lib/adminWrites';
import {
    EditorShell, Section, TextField, LanguageField, CoverField, NotifyField,
    useForm, useSaver, useNotify, useSameTitle, useCoverPreview, pick, saveCover, NO_COVER,
} from '@/components/admin/editor';

const GROUPS = {
    audio_series: { noun: 'Series', what: 'audio series', back: '/admin/audios', folder: 'series_covers', shape: 'square', counter: 'count', items: 'audios', hint: 'A square picture looks best.' },
    video_playlists: { noun: 'Playlist', what: 'playlist', back: '/admin/videos', folder: 'playlist_covers', shape: 'wide', counter: 'count', items: 'videos', hint: 'A wide picture (16:9) looks best.' },
    podcast_shows: { noun: 'Show', what: 'podcast show', back: '/admin/podcasts', folder: 'podcast_covers', shape: 'square', counter: 'episodeCount', items: 'episodes', hint: 'A square picture looks best.', host: true },
    ebook_collections: { noun: 'Collection', what: 'eBook collection', back: '/admin/ebooks', folder: 'ebook_collection_covers', shape: 'book', counter: 'bookCount', items: 'eBooks', hint: 'A tall picture looks best.' },
    gallery_albums: { noun: 'Album', what: 'photo album', back: '/admin/gallery', folder: 'album_covers', shape: 'square', counter: 'photoCount', items: 'photos', hint: 'A square picture looks best.', noLanguage: true },
};

/** Audio series, playlists, podcast shows, eBook collections and photo albums. */
export default function GroupForm({ col, item, onAgain }) {
    const g = GROUPS[col];
    const saver = useSaver({ col, item, back: g.back, noun: g.noun, onAgain, drafts: false });
    const [form, set] = useForm(pick(item, { title: '', description: '', ...(g.noLanguage ? {} : { category: 'English' }), ...(g.host ? { host: 'Al-Asad Foundation' } : {}) }));
    const [cover, setCover] = useState({ url: item?.cover || '', file: null });
    const notify = useNotify({ kind: col, title: form.title, body: form.description, item, on: false });
    const same = useSameTitle(col, form.title, item?.id);
    const coverUrl = useCoverPreview(cover);
    const title = form.title.trim();

    const build = async () => {
        const picture = await saveCover(cover, g.folder, NO_COVER);
        const data = { ...form, title, description: form.description.trim(), cover: picture };
        return { data: item ? data : { ...data, status: 'Active', [g.counter]: 0 }, image: picture };
    };
    // The server renames the items of a series, playlist, show or collection. Photos keep a copy of their album's name.
    const after = async () => {
        if (col !== 'gallery_albums' || !item || !item.title || item.title === title) return '';
        const photos = await getDocs(query(collection(db, 'gallery_photos'), where('albumId', '==', item.id)));
        if (photos.empty) return '';
        const batch = writeBatch();
        photos.docs.forEach((d) => batch.update(d.ref, { albumTitle: title }));
        await batch.commit();
        return '';
    };

    return (
        <EditorShell title={`${item ? 'Edit' : 'New'} ${g.what}`} subtitle={item ? form.title : `Keep related ${g.items} together`} saver={saver} notify={notify} watch={[form, cover]}
            need={[['title', 'a name', !title], ['title', 'a different name', same]]}
            onSave={(p) => saver.save({ pub: p, notify, build, after })}
            side={<>
                <Section title="Cover picture" icon={ImageIcon}><CoverField shape={g.shape} value={cover} onChange={setCover} hint={g.hint} /></Section>
                <NotifyField value={notify} image={coverUrl} />
            </>}>
            <Section title="Details" icon={FileText}>
                <TextField id="title" label="Name" required big max={160} value={form.title} onChange={set('title')} placeholder={`Name of the ${g.what}`} error={same ? `There is already a ${g.what} with this name.` : ''} />
                {g.host && <TextField id="host" label="Host" icon={Mic} max={160} value={form.host} onChange={set('host')} />}
                <TextField id="description" label="Description" note="(optional)" rows={4} max={2000} value={form.description} onChange={set('description')} placeholder={`What will people find in this ${g.noun.toLowerCase()}?`} />
            </Section>
            {!g.noLanguage && <Section title="Language" hint={`Only ${g.items} in this language can be added.`} icon={FolderOpen}><LanguageField label="" value={form.category} onChange={set('category')} /></Section>}
        </EditorShell>
    );
}
