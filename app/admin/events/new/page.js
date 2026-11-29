"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection } from 'firebase/firestore';
import { addDoc } from '@/lib/adminWrites';
import { useModal } from '@/context/ModalContext';
import EventForm from '@/components/admin/EventForm';

export default function CreateEventPage() {
    const router = useRouter();
    const { showSuccess, showError } = useModal();

    const create = async (data) => {
        try {
            await addDoc(collection(db, 'events'), data);
            showSuccess({ title: 'Event Created', message: 'The event has been added to the calendar.', onConfirm: () => router.push('/admin/events') });
        } catch (error) {
            showError({ title: 'Could not create the event', message: error.message });
        }
    };
    return <EventForm heading="New Event" subheading="Schedule an upcoming program or gathering." submitLabel="Publish Event" onSubmit={create} />;
}
