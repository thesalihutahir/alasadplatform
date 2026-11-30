import GalleryPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Photo Gallery',
  description: 'Photos from Al-Asad Education Foundation programs and events.',
  path: '/media/gallery',
});

export default function Page() {
  return <GalleryPage />;
}
