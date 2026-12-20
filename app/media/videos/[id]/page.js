import { notFound } from 'next/navigation';
import WatchVideoClientPage from './ClientPage';
import { detailMetadata, getInitialItem } from '@/lib/seo';

import JsonLd from '@/components/JsonLd';
import { videoLd } from '@/lib/structuredData';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'videos', id, urlPath: '/media/videos', suffix: 'Al-Asad Education Foundation', fallbackDescription: 'Watch this video from Al-Asad Education Foundation.',
    imageField: 'thumbnail', ogType: 'video.other', notFound,
  });
}

export default async function Page({ params }) {
  const { id } = await params;
  // Loaded on the server (shared with generateMetadata) so the content is in the HTML.
  const initial = await getInitialItem('videos', id);
  return (
    <>
      <JsonLd data={videoLd(initial, id)} />
      <WatchVideoClientPage initial={initial} />
    </>
  );
}
