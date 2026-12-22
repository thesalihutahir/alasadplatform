"use client";

import { useState } from 'react';
import { CreditCard, FileText, Hash, Image as ImageIcon, Landmark, Settings2 } from 'lucide-react';
import { EditorShell, Section, TextField, Choices, CoverField, useForm, useSaver, pick, saveCover, NO_COVER } from '@/components/admin/editor';

export default function FundForm({ item, onAgain }) {
    const saver = useSaver({ col: 'donation_funds', item, back: '/admin/donations', noun: 'Fund', onAgain, drafts: false });
    const [form, set] = useForm(pick(item, { title: '', tagline: '', description: '', status: 'Active', visibility: 'Public' }));
    const [bank, setBank] = useForm(pick(item?.bankDetails, { bankName: '', accountName: '', accountNumber: '' }));
    const [cover, setCover] = useState({ url: item?.coverImage || '', file: null });
    const build = async () => {
        const data = { ...form, title: form.title.trim(), bankDetails: { ...item?.bankDetails, ...bank }, coverImage: await saveCover(cover, 'funds', NO_COVER) };
        return { data: item ? data : { ...data, raised: 0, donorCount: 0 } };
    };
    return (
        <EditorShell title={item ? 'Edit fund' : 'New fund'} subtitle={item ? form.title : 'A cause people can give to'} saver={saver} watch={[form, bank, cover]}
            need={[['title', 'a title', !form.title.trim()], ['description', 'a description', !form.description.trim()]]}
            onSave={(p) => saver.save({ pub: p, build })}
            side={<>
                <Section title="Cover picture" icon={ImageIcon}><CoverField value={cover} onChange={setCover} hint="A wide picture (16:9) looks best." /></Section>
                <Section title="Settings" icon={Settings2}>
                    <Choices label="Who can see it" value={form.visibility} onChange={set('visibility')} options={[{ value: 'Public', label: 'Everyone' }, { value: 'Hidden', label: 'Hidden' }]} />
                    <Choices label="Donations" value={form.status} onChange={set('status')} options={[{ value: 'Active', label: 'Open' }, { value: 'Paused', label: 'Paused' }]} />
                </Section>
            </>}>
            <Section title="Details" icon={FileText}>
                <TextField id="title" label="Title" required big max={160} value={form.title} onChange={set('title')} placeholder="Name of the fund" />
                <TextField id="tagline" label="Short line" note="(optional)" max={160} value={form.tagline} onChange={set('tagline')} placeholder="Shown under the title" />
                <TextField id="description" label="Description" required rows={6} max={5000} value={form.description} onChange={set('description')} placeholder="The cause, the goal, and how the money will be used" />
            </Section>
            <Section title="Bank transfer" hint="Shown to people who choose to pay by transfer." icon={Landmark}>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <TextField id="bank" label="Bank" icon={Landmark} max={120} value={bank.bankName} onChange={setBank('bankName')} placeholder="Name of the bank" />
                    <TextField id="account-number" label="Account number" icon={Hash} inputMode="numeric" max={20} value={bank.accountNumber} onChange={setBank('accountNumber')} placeholder="0000000000" />
                </div>
                <TextField id="account-name" label="Account name" icon={CreditCard} max={160} value={bank.accountName} onChange={setBank('accountName')} />
            </Section>
        </EditorShell>
    );
}
