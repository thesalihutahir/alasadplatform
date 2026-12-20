import { notFound } from 'next/navigation';
import BookReadPage from './ClientPage';
import { detailMetadata, getInitialItem } from '@/lib/seo';

import JsonLd from '@/components/JsonLd';
import { bookLd } from '@/lib/structuredData';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'ebooks', id, urlPath: '/media/ebooks/read', suffix: 'Al-Asad eBooks',
    fallbackDescription: 'Read this eBook from Al-Asad Education Foundation.', imageField: 'coverUrl', ogType: 'book', notFound,
  });
}

export default async function Page({ params }) {
  const { id } = await params;
  // Loaded on the server (shared with generateMetadata) so the content is in the HTML.
  const initial = await getInitialItem('ebooks', id);
  return (
    <>
      <JsonLd data={bookLd(initial, id)} />
      <BookReadPage initial={initial} />
    </>
  );
}
