"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import CustomSelect from '@/components/CustomSelect';
import CustomDatePicker from '@/components/CustomDatePicker';
import { ArrowLeft, Save, Loader2, Calendar, MapPin, Clock, AlignLeft, Type } from 'lucide-react';

const CATEGORIES = [
    { value: 'Islamic', label: 'Islamic / Religious' },
    { value: 'Community', label: 'Community Gathering' },
    { value: 'Educational', label: 'Educational / Workshop' },
    { value: 'Fundraiser', label: 'Fundraiser' },
];
const STATUSES = [
    { value: 'Upcoming', label: 'Upcoming' },
    { value: 'Concluded', label: 'Concluded' },
    { value: 'Postponed', label: 'Postponed' },
];
export const EMPTY_EVENT = {
    title: '', category: 'Community', date: new Date().toISOString().split('T')[0], time: '10:00',
    location: '', description: '', status: 'Upcoming',
};

/** Shared by "New event" and "Edit event". onSubmit(formData) must throw on failure. */
export default function EventForm({ heading, subheading, initial = EMPTY_EVENT, submitLabel, onSubmit }) {
    const [formData, setFormData] = useState({ ...EMPTY_EVENT, ...initial });
    const [busy, setBusy] = useState(false);
    const set = (name, value) => setFormData((p) => ({ ...p, [name]: value }));
    const handleChange = (e) => set(e.target.name, e.target.value);

    const submit = async (e) => {
        e.preventDefault();
        if (!formData.title.trim() || !formData.date) return;
        setBusy(true);
        try { await onSubmit({ ...formData, title: formData.title.trim() }); }
        finally { setBusy(false); }
    };

    return (
        <form onSubmit={submit} className="max-w-4xl mx-auto pb-20 font-lato">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 bg-gray-50 z-20 py-4 border-b border-gray-200">
                <div className="flex items-center gap-4">
                    <Link href="/admin/events" aria-label="Back to events" className="p-2 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-6 h-6 text-gray-600" /></Link>
                    <div>
                        <h1 className="font-agency text-3xl text-brand-brown-dark">{heading}</h1>
                        <p className="font-lato text-sm text-gray-500">{subheading}</p>
                    </div>
                </div>
                <button type="submit" disabled={busy || !formData.title.trim()}
                    className="flex items-center justify-center gap-2 px-6 py-2.5 bg-brand-gold text-white font-bold rounded-xl shadow-md hover:bg-brand-brown-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" aria-hidden="true" />}{submitLabel}
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
                <div className="md:col-span-2 space-y-6">
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-5">
                        <div>
                            <label htmlFor="ev-title" className="block text-xs font-bold text-gray-500 uppercase mb-2">Event Title <span className="text-red-500">*</span></label>
                            <div className="relative">
                                <Type className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" aria-hidden="true" />
                                <input id="ev-title" type="text" name="title" required maxLength={160} value={formData.title} onChange={handleChange} placeholder="e.g. Annual Ramadan Tafsir"
                                    className="w-full pl-10 p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold text-brand-brown-dark focus:outline-none focus:ring-2 focus:ring-brand-gold/50" />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="ev-desc" className="block text-xs font-bold text-gray-500 uppercase mb-2">Description</label>
                            <div className="relative">
                                <AlignLeft className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" aria-hidden="true" />
                                <textarea id="ev-desc" name="description" rows="4" maxLength={2000} value={formData.description} onChange={handleChange} placeholder="Brief details about the event..."
                                    className="w-full pl-10 p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50" />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="ev-loc" className="block text-xs font-bold text-gray-500 uppercase mb-2">Location / Venue</label>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" aria-hidden="true" />
                                <input id="ev-loc" type="text" name="location" maxLength={200} value={formData.location} onChange={handleChange} placeholder="e.g. Main Auditorium or Zoom Link"
                                    className="w-full pl-10 p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50" />
                            </div>
                        </div>
                    </div>
                </div>
                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-5">
                        <CustomSelect label="Category" options={CATEGORIES} value={formData.category} onChange={(v) => set('category', v)} />
                        <CustomSelect label="Status" options={STATUSES} value={formData.status} onChange={(v) => set('status', v)} />
                        <CustomDatePicker label="Event Date" value={formData.date} onChange={(v) => set('date', v)} icon={Calendar} />
                        <div>
                            <label htmlFor="ev-time" className="block text-xs font-bold text-gray-500 uppercase mb-2">Time</label>
                            <div className="relative">
                                <Clock className="absolute left-3 top-3.5 w-4 h-4 text-gray-400" aria-hidden="true" />
                                <input id="ev-time" type="time" name="time" value={formData.time} onChange={handleChange}
                                    className="w-full pl-10 p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-gold/50" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </form>
    );
}
