"use client";

import { editPage } from '@/components/admin/editor';
import VideoForm from '@/components/admin/forms/VideoForm';

export default editPage(VideoForm, 'podcasts', '/admin/podcasts', { kind: 'podcasts' });
