"use client";

import { editPage } from '@/components/admin/editor';
import EventForm from '@/components/admin/forms/EventForm';

export default editPage(EventForm, 'events', '/admin/events');
