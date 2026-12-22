"use client";

import { editPage } from '@/components/admin/editor';
import ProgramForm from '@/components/admin/forms/ProgramForm';

export default editPage(ProgramForm, 'programs', '/admin/programs');
