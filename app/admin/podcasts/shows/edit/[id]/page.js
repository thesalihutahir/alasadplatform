"use client";

import { editPage } from '@/components/admin/editor';
import GroupForm from '@/components/admin/forms/GroupForm';

export default editPage(GroupForm, 'podcast_shows', '/admin/podcasts', { col: 'podcast_shows' });
