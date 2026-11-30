import { notFound } from 'next/navigation';
import ViewSeriesClientPage from './ClientPage';
import { detailMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'audio_series', id, urlPath: '/media/audios/series', suffix: 'Al-Asad Audio Series', fallbackDescription: 'Listen to this audio series from Al-Asad Education Foundation.',
    imageField: 'cover', ogType: 'website', notFound,
  });
}

export default function Page() {
  return <ViewSeriesClientPage />;
}
