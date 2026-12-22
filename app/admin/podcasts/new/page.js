"use client";

import { newPage } from '@/components/admin/editor';
import VideoForm from '@/components/admin/forms/VideoForm';

export default newPage(VideoForm, { kind: 'podcasts' });
