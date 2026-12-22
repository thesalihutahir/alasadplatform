"use client";

import { editPage } from '@/components/admin/editor';
import VideoForm from '@/components/admin/forms/VideoForm';

export default editPage(VideoForm, 'videos', '/admin/videos', { kind: 'videos' });
