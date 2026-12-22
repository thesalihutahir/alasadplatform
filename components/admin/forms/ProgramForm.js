"use client";

import { useState } from 'react';
import { Activity, FileText, Image as ImageIcon, Layers, MapPin, Users } from 'lucide-react';
import MarkdownEditor from '@/components/admin/MarkdownEditor';
import {
    EditorShell, Section, Field, TextField, SelectField, CoverField, NotifyField,
    useForm, useSaver, useNotify, useCoverPreview, pick, saveCover, isArabic,
} from '@/components/admin/editor';

const PILLARS = ['Educational Support', 'Community Development', 'Training & Innovation'];
const STATUSES = ['Upcoming', 'Active', 'Completed', 'Paused'];

export default function ProgramForm({ item, onAgain }) {
    const saver = useSaver({ col: 'programs', item, back: '/admin/programs', noun: 'Program', onAgain, drafts: false });
    const [form, set] = useForm(pick(item, { title: '', category: PILLARS[0], status: 'Active', location: '', beneficiaries: '', excerpt: '', content: '' }));
    const [cover, setCover] = useState({ url: item?.coverImage || '', file: null });
    const notify = useNotify({ kind: 'programs', title: form.title, body: form.excerpt, item });
    const coverUrl = useCoverPreview(cover);
    const build = async () => {
        const coverImage = await saveCover(cover, 'programs/covers');
        return { data: { ...form, title: form.title.trim(), coverImage }, image: coverImage };
    };
    return (
        <EditorShell title={item ? 'Edit program' : 'New program'} subtitle={item ? form.title : 'Share the work of the foundation'} saver={saver} notify={notify} watch={[form, cover]}
            need={[['title', 'a title', !form.title.trim()], ['excerpt', 'a short summary', !form.excerpt.trim()]]}
            onSave={(p) => saver.save({ pub: p, notify, build })}
            side={<>
                <Section title="Cover picture" icon={ImageIcon}><CoverField value={cover} onChange={setCover} hint="A wide picture (16:9) looks best." /></Section>
                <Section title="Facts" icon={Activity}>
                    <SelectField id="pillar" label="Area of work" icon={Layers} value={form.category} onChange={set('category')} options={PILLARS} />
                    <SelectField id="status" label="Stage" icon={Activity} value={form.status} onChange={set('status')} options={STATUSES} />
                    <TextField id="location" label="Location" note="(optional)" icon={MapPin} max={160} value={form.location} onChange={set('location')} placeholder="Katsina City" />
                    <TextField id="beneficiaries" label="Who benefits" note="(optional)" icon={Users} max={160} value={form.beneficiaries} onChange={set('beneficiaries')} placeholder="Students, widows, orphans" />
                </Section>
                <NotifyField value={notify} image={coverUrl} />
            </>}>
            <Section title="Details" icon={FileText}>
                <TextField id="title" label="Title" required big max={160} value={form.title} onChange={set('title')} placeholder="Name of the program" />
                <TextField id="excerpt" label="Short summary" required rows={3} max={300} value={form.excerpt} onChange={set('excerpt')} placeholder="One or two sentences, shown on the card" />
                <Field label="Full description" note="(optional)"><MarkdownEditor id="content" label="Full description" value={form.content} onChange={set('content')} rows={12} isRTL={isArabic(form.content)} placeholder="Goals, activities and results" /></Field>
            </Section>
        </EditorShell>
    );
}
