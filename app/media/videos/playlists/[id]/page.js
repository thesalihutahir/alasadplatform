import { notFound } from 'next/navigation';
import PlaylistViewClientPage from './ClientPage';
import { detailMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'video_playlists', id, urlPath: '/media/videos/playlists', suffix: 'Al-Asad Video Series', fallbackDescription: 'Watch this video series from Al-Asad Education Foundation.',
    imageField: 'cover', ogType: 'website', notFound,
  });
}

export default function Page() {
  return <PlaylistViewClientPage />;
}
