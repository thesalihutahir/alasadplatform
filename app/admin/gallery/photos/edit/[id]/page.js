"use client";

import { editPage } from '@/components/admin/editor';
import PhotoForm from '@/components/admin/forms/PhotosForm';

export default editPage(PhotoForm, 'gallery_photos', '/admin/gallery');
