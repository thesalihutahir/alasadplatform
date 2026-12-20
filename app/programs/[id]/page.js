import { notFound } from 'next/navigation';
import ProgramDetailsPage from './ClientPage';
import { detailMetadata, getInitialItem } from '@/lib/seo';

import JsonLd from '@/components/JsonLd';
import { programLd } from '@/lib/structuredData';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'programs', id, urlPath: '/programs', suffix: 'Al-Asad Programs',
    fallbackDescription: 'Learn about this program from Al-Asad Education Foundation.', imageField: 'coverImage', ogType: 'article', notFound,
  });
}

export default async function Page({ params }) {
  const { id } = await params;
  // Loaded on the server (shared with generateMetadata) so the content is in the HTML.
  const initial = await getInitialItem('programs', id);
  return (
    <>
      <JsonLd data={programLd(initial, id)} />
      <ProgramDetailsPage initial={initial} />
    </>
  );
}
