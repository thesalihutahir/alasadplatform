"use client";

import { editPage } from '@/components/admin/editor';
import GroupForm from '@/components/admin/forms/GroupForm';

export default editPage(GroupForm, 'audio_series', '/admin/audios', { col: 'audio_series' });
