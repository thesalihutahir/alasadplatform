"use client";

import { editPage } from '@/components/admin/editor';
import EbookForm from '@/components/admin/forms/EbookForm';

export default editPage(EbookForm, 'ebooks', '/admin/ebooks');
