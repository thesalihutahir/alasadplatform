import { notFound } from 'next/navigation';
import WatchVideoClientPage from './ClientPage';
import { detailMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'videos', id, urlPath: '/media/videos', suffix: 'Al-Asad Education Foundation', fallbackDescription: 'Watch this video from Al-Asad Education Foundation.',
    imageField: 'thumbnail', ogType: 'video.other', notFound,
  });
}

export default function Page() {
  return <WatchVideoClientPage />;
}
