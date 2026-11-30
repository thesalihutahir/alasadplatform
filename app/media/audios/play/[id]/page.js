import { notFound } from 'next/navigation';
import AudioPlayClientPage from './ClientPage';
import { detailMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'audios', id, urlPath: '/media/audios/play', suffix: 'Al-Asad Audio Library', fallbackDescription: 'Listen to this audio lecture from Al-Asad Education Foundation.',
    imageField: 'thumbnail', ogType: 'music.song', notFound,
  });
}

export default function Page() {
  return <AudioPlayClientPage />;
}
