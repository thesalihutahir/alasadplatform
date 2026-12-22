"use client";

import { CalendarDays, FileText, MapPin } from 'lucide-react';
import CustomTimePicker from '@/components/CustomTimePicker';
import { EditorShell, Section, Field, TextField, SelectField, DateField, NotifyField, useForm, useSaver, useNotify, pick, today } from '@/components/admin/editor';
import { fmtDate } from '@/components/admin/kit';

const CATEGORIES = [
    { value: 'Islamic', label: 'Islamic / Religious' }, { value: 'Community', label: 'Community gathering' },
    { value: 'Educational', label: 'Educational / Workshop' }, { value: 'Fundraiser', label: 'Fundraiser' },
];
const STATUSES = ['Upcoming', 'Concluded', 'Postponed'];

export default function EventForm({ item, onAgain }) {
    const saver = useSaver({ col: 'events', item, back: '/admin/events', noun: 'Event', onAgain, drafts: false });
    const [form, set] = useForm(pick(item, { title: '', category: 'Community', date: today(), time: '10:00', location: '', description: '', status: 'Upcoming' }));
    const notify = useNotify({ kind: 'events', title: form.title, body: [fmtDate(form.date), form.location].filter(Boolean).join(', '), item });
    return (
        <EditorShell title={item ? 'Edit event' : 'New event'} subtitle={item ? form.title : 'Add a gathering to the calendar'} saver={saver} notify={notify} watch={form}
            need={[['title', 'a title', !form.title.trim()], ['event-date', 'a date', !form.date]]}
            onSave={(p) => saver.save({ pub: p, notify, build: async () => ({ data: { ...form, title: form.title.trim() } }) })}
            side={<>
                <Section title="When" icon={CalendarDays} id="event-date">
                    <DateField label="Date" required value={form.date} onChange={set('date')} />
                    <Field id="event-time" label="Time"><CustomTimePicker id="event-time" value={form.time} onChange={set('time')} /></Field>
                    <SelectField id="status" label="Stage" value={form.status} onChange={set('status')} options={STATUSES} />
                </Section>
                <NotifyField value={notify} />
            </>}>
            <Section title="Details" icon={FileText}>
                <TextField id="title" label="Title" required big max={160} value={form.title} onChange={set('title')} placeholder="For example: Annual Ramadan Tafsir" />
                <SelectField id="category" label="Kind of event" value={form.category} onChange={set('category')} options={CATEGORIES} />
                <TextField id="location" label="Venue" note="(optional)" icon={MapPin} max={200} value={form.location} onChange={set('location')} placeholder="Main auditorium" />
                <TextField id="description" label="Description" note="(optional)" rows={5} max={2000} value={form.description} onChange={set('description')} placeholder="What should people know?" />
            </Section>
        </EditorShell>
    );
}
