"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { updateDoc } from '@/lib/adminWrites';
import { useModal } from '@/context/ModalContext';
import EventForm from '@/components/admin/EventForm';
import { Loader2 } from 'lucide-react';

export default function EditEventPage() {
    const { id } = useParams();
    const router = useRouter();
    const { showSuccess, showError } = useModal();
    const [initial, setInitial] = useState(null);

    useEffect(() => {
        getDoc(doc(db, 'events', id)).then((snap) => {
            if (!snap.exists() || snap.data().trashed) {
                showError({ title: 'Event not found', message: 'This event no longer exists or is in the Trash.' });
                router.push('/admin/events');
                return;
            }
            const d = snap.data();
            setInitial({ title: d.title || '', category: d.category || 'Community', date: d.date || '', time: d.time || '', location: d.location || '', description: d.description || '', status: d.status || 'Upcoming' });
        }).catch((e) => { showError({ message: e.message }); router.push('/admin/events'); });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    const save = async (data) => {
        try {
            await updateDoc(doc(db, 'events', id), data);
            showSuccess({ title: 'Event Updated', message: 'Your changes have been saved.', onConfirm: () => router.push('/admin/events') });
        } catch (error) {
            showError({ title: 'Could not save', message: error.message });
        }
    };

    if (!initial) return <div className="flex h-96 items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-brand-gold" /></div>;
    return <EventForm heading="Edit Event" subheading="Update the details of this event." initial={initial} submitLabel="Save Changes" onSubmit={save} />;
}
