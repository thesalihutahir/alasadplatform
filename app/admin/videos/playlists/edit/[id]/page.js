"use client";

import { editPage } from '@/components/admin/editor';
import GroupForm from '@/components/admin/forms/GroupForm';

export default editPage(GroupForm, 'video_playlists', '/admin/videos', { col: 'video_playlists' });
