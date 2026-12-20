import { notFound } from 'next/navigation';
import AudioPlayClientPage from './ClientPage';
import { detailMetadata, getInitialItem } from '@/lib/seo';

import JsonLd from '@/components/JsonLd';
import { audioLd } from '@/lib/structuredData';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'audios', id, urlPath: '/media/audios/play', suffix: 'Al-Asad Audio Library', fallbackDescription: 'Listen to this audio lecture from Al-Asad Education Foundation.',
    imageField: 'thumbnail', ogType: 'music.song', notFound,
  });
}

export default async function Page({ params }) {
  const { id } = await params;
  // Loaded on the server (shared with generateMetadata) so the content is in the HTML.
  const initial = await getInitialItem('audios', id);
  return (
    <>
      <JsonLd data={audioLd(initial, id)} />
      <AudioPlayClientPage initial={initial} />
    </>
  );
}
