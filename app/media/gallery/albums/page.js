import AllAlbumsPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Photo Albums',
  description: 'Browse photo albums from our programs and events.',
  path: '/media/gallery/albums',
});

export default function Page() {
  return <AllAlbumsPage />;
}
