"use client";

import { useState } from 'react';
import { BookOpen, Building2, FileText, FolderOpen, Image as ImageIcon, User } from 'lucide-react';
import { useModal } from '@/context/ModalContext';
import { uploadFile } from '@/lib/adminUpload';
import PublishPanel from '@/components/admin/PublishPanel';
import {
    EditorShell, Section, TextField, LanguageField, GroupField, FileField, CoverField, SelectField, NotifyField,
    useForm, useSaver, useNotify, usePub, useSameTitle, useCoverPreview, pick, saveCover, mb, titleFromFile,
} from '@/components/admin/editor';

const OURS = 'Al-Asad Education Foundation';

export default function EbookForm({ item, onAgain }) {
    const { showError } = useModal();
    const saver = useSaver({ col: 'ebooks', item, back: '/admin/ebooks', noun: 'eBook', onAgain });
    const [form, set, patch] = useForm(pick(item, { title: '', author: '', collection: '', language: 'English', publisher: OURS, access: 'Free', year: String(new Date().getFullYear()), description: '' }));
    const [outside, setOutside] = useState(!!form.publisher && form.publisher !== OURS);
    const [file, setFile] = useState(null);
    const [cover, setCover] = useState({ url: item?.coverUrl || '', file: null });
    const [pub, setPub] = usePub(item);
    const notify = useNotify({ kind: 'ebooks', title: form.title, body: form.description || form.author, item });
    const same = useSameTitle('ebooks', form.title, item?.id);
    const coverUrl = useCoverPreview(cover);
    const current = file ? { name: file.name, size: mb(file.size) } : item?.fileUrl ? { name: item.fileName || 'Book file', size: [item.fileFormat, item.fileSize].filter(Boolean).join(' · ') } : null;

    const choose = (f) => {
        if (!/\.(pdf|epub)$/i.test(f.name)) { showError({ title: 'Choose another file', message: 'The book must be a PDF or EPUB file.' }); return; }
        if (f.size > 50 * 1048576) { showError({ title: 'That file is too large', message: `It is ${mb(f.size)}. The limit is 50 MB.` }); return; }
        setFile(f); patch((s) => (s.title.trim() ? {} : { title: titleFromFile(f.name) }));
    };
    const build = async (onProgress) => {
        const [fileUrl, picture] = await Promise.all([file ? uploadFile(file, 'ebooks/docs', { onProgress }) : item?.fileUrl || '', saveCover(cover, 'ebooks/covers')]);
        const data = { ...form, title: form.title.trim(), author: form.author.trim(), publisher: form.publisher.trim(), fileUrl, coverUrl: picture };
        if (file) Object.assign(data, { fileName: file.name, fileFormat: file.name.split('.').pop().toUpperCase(), fileSize: mb(file.size) });
        return { data: item ? data : { ...data, downloads: 0, reads: 0 }, image: picture };
    };

    return (
        <EditorShell title={item ? 'Edit eBook' : 'New eBook'} subtitle={item ? form.title : 'Add a book to the library'} saver={saver} pub={pub} notify={notify} watch={[form, file, cover, pub]}
            need={[['title', 'a title', !form.title.trim()], ['book-file', 'the book file', !current], ['cover', 'a cover', !cover.file && !cover.url], ['publisher', 'the publisher', !form.publisher.trim()]]}
            onSave={(p) => saver.save({ pub: p, notify, build })}
            side={<>
                <Section title="Cover" icon={ImageIcon}><CoverField shape="book" required value={cover} onChange={setCover} hint="A tall picture, like a book cover." /></Section>
                <Section title="Organise" icon={FolderOpen}>
                    <LanguageField value={form.language} onChange={(v) => patch({ language: v, collection: '' })} />
                    <GroupField col="ebook_collections" noun="collection" label="Collection" value={form.collection} onChange={set('collection')} language={form.language} extra={{ bookCount: 0 }} />
                </Section>
                <PublishPanel value={pub} onChange={setPub} />
                <NotifyField value={notify} status={pub.status} image={coverUrl} />
            </>}>
            <Section title="Book file" icon={BookOpen}>
                <FileField id="book-file" required current={current} onPick={choose} onRemove={file ? () => setFile(null) : null} removeLabel={item?.fileUrl ? 'Keep the current file' : 'Remove'} accept=".pdf,.epub" title="Choose the book" hint="PDF or EPUB, up to 50 MB" icon={BookOpen} />
            </Section>
            <Section title="Details" icon={FileText}>
                <TextField id="title" label="Title" required big max={200} value={form.title} onChange={set('title')} placeholder="Title of the book" warning={same ? 'Another eBook already has this title.' : ''} />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_110px]">
                    <TextField id="author" label="Author" icon={User} max={160} value={form.author} onChange={set('author')} placeholder="Name of the author" />
                    <TextField id="year" label="Year" inputMode="numeric" max={9} value={form.year} onChange={set('year')} />
                </div>
                <SelectField id="publisher-kind" label="Publisher" icon={Building2} value={outside ? 'other' : OURS} options={[{ value: OURS, label: OURS }, { value: 'other', label: 'Another publisher' }]}
                    onChange={(v) => { setOutside(v === 'other'); patch({ publisher: v === 'other' ? '' : OURS }); }} />
                {outside && <TextField id="publisher" label="Name of the publisher" required max={160} value={form.publisher} onChange={set('publisher')} />}
                <TextField id="description" label="Description" note="(optional)" rows={5} max={5000} value={form.description} onChange={set('description')} placeholder="What is the book about?" />
            </Section>
        </EditorShell>
    );
}
