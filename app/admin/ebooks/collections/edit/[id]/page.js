"use client";

import { editPage } from '@/components/admin/editor';
import GroupForm from '@/components/admin/forms/GroupForm';

export default editPage(GroupForm, 'ebook_collections', '/admin/ebooks', { col: 'ebook_collections' });
