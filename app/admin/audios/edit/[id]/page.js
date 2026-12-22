"use client";

import { editPage } from '@/components/admin/editor';
import AudioForm from '@/components/admin/forms/AudioForm';

export default editPage(AudioForm, 'audios', '/admin/audios');
