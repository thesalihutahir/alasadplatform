"use client";

import { editPage } from '@/components/admin/editor';
import FlyerForm from '@/components/admin/forms/FlyerForm';

export default editPage(FlyerForm, 'gallery_photos', '/admin/flyers');
