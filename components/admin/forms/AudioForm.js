"use client";

import { useState } from 'react';
import { AudioLines, FileText, FolderOpen, Mic } from 'lucide-react';
import { useModal } from '@/context/ModalContext';
import { uploadFile } from '@/lib/adminUpload';
import { optimiseAudioWithNotice } from '@/lib/audioOptimise';
import PublishPanel from '@/components/admin/PublishPanel';
import {
    EditorShell, Section, TextField, LanguageField, GroupField, DateField, FileField, NotifyField,
    useForm, useSaver, useNotify, usePub, useSameTitle, useFileUrl, pick, today, mb, titleFromFile,
} from '@/components/admin/editor';

const SPEAKER = "Sheikh Goni Dr. Muneer Ja'afar";

/** Checks an audio file and makes it smaller. Returns null (after telling the admin) when it cannot be used. */
export async function prepareAudio(file, showError) {
    if (!file.type.startsWith('audio/')) { showError({ title: 'Choose another file', message: 'That is not an audio file.' }); return null; }
    if (file.size > 300 * 1048576) { showError({ title: 'That file is too large', message: 'The limit is 300 MB. Please split it into parts.' }); return null; }
    const { file: small } = await optimiseAudioWithNotice(file);
    if (small.size > 50 * 1048576) { showError({ title: 'That file is too large', message: 'Even after making it smaller it is over 50 MB. Please split it into parts.' }); return null; }
    return small;
}

export default function AudioForm({ item, onAgain }) {
    const { showError } = useModal();
    const saver = useSaver({ col: 'audios', item, back: '/admin/audios', noun: 'Audio', onAgain });
    const [form, set, patch] = useForm(pick(item, { title: '', speaker: SPEAKER, category: 'English', series: '', date: today(), description: '' }));
    const [file, setFile] = useState(null);
    const [preparing, setPreparing] = useState(false);
    const [pub, setPub] = usePub(item);
    const notify = useNotify({ kind: 'audios', title: form.title, body: form.description || form.speaker, item });
    const same = useSameTitle('audios', form.title, item?.id);
    const local = useFileUrl(file);
    const current = file ? { name: file.name, size: mb(file.size) } : item?.audioUrl ? { name: item.fileName || 'Audio file', size: item.fileSize } : null;

    const choose = async (f) => {
        setPreparing(true);
        try {
            const ready = await prepareAudio(f, showError);
            if (ready) { setFile(ready); patch((s) => (s.title.trim() ? {} : { title: titleFromFile(ready.name) })); }
        } finally { setPreparing(false); }
    };

    const build = async (onProgress) => {
        const data = { ...form, title: form.title.trim(), speaker: form.speaker.trim() };
        if (file) {
            data.audioUrl = await uploadFile(file, 'audios', { onProgress, metadata: { contentType: file.type, contentDisposition: `attachment; filename="${file.name.replace(/["\\\r\n]/g, '')}"` } });
            data.fileName = file.name; data.fileSize = mb(file.size);
        }
        return { data: item ? data : { ...data, plays: 0, downloads: 0 } };
    };

    return (
        <EditorShell title={item ? 'Edit audio' : 'New audio'} subtitle={item ? form.title : 'Add a lecture, sermon or recitation'} saver={saver} pub={pub} notify={notify}
            waiting={preparing ? 'Getting the audio ready' : ''} watch={[form, file, pub]}
            need={[['title', 'a title', !form.title.trim()], ['audio-file', 'an audio file', !current]]}
            onSave={(p) => saver.save({ pub: p, notify, build })}
            side={<>
                <Section title="Organise" icon={FolderOpen}>
                    <LanguageField value={form.category} onChange={(v) => patch({ category: v, series: '' })} />
                    <GroupField col="audio_series" noun="series" label="Series" value={form.series} onChange={set('series')} language={form.category} extra={{ count: 0 }} />
                    <DateField label="Date" value={form.date} onChange={set('date')} />
                </Section>
                <PublishPanel value={pub} onChange={setPub} />
                <NotifyField value={notify} status={pub.status} />
            </>}>
            <Section title="Audio" icon={AudioLines}>
                <FileField id="audio-file" required current={current} busy={preparing} onPick={choose} onRemove={file ? () => setFile(null) : null} removeLabel={item?.audioUrl ? 'Keep the current file' : 'Remove'}
                    accept="audio/*" title="Choose an audio file" hint="MP3, M4A, WAV and others. It is made smaller before upload." icon={AudioLines}>
                    {(local || item?.audioUrl) && <audio controls preload="none" src={local || item.audioUrl} className="mt-3 h-10 w-full" />}
                </FileField>
            </Section>
            <Section title="Details" icon={FileText}>
                <TextField id="title" label="Title" required big max={200} value={form.title} onChange={set('title')} placeholder="For example: Tafsir of Surah Al-Kahf, part 3" warning={same ? 'Another audio already has this title.' : ''} />
                <TextField id="speaker" label="Speaker" icon={Mic} max={160} value={form.speaker} onChange={set('speaker')} />
                <TextField id="description" label="Description" note="(optional)" rows={5} max={5000} value={form.description} onChange={set('description')} placeholder="What is it about?" />
            </Section>
        </EditorShell>
    );
}
