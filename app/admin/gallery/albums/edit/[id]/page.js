"use client";

import { editPage } from '@/components/admin/editor';
import GroupForm from '@/components/admin/forms/GroupForm';

export default editPage(GroupForm, 'gallery_albums', '/admin/gallery', { col: 'gallery_albums' });
