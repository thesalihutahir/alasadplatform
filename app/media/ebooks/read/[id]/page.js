import { notFound } from 'next/navigation';
import BookReadPage from './ClientPage';
import { detailMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'ebooks', id, urlPath: '/media/ebooks/read', suffix: 'Al-Asad eBooks',
    fallbackDescription: 'Read this eBook from Al-Asad Education Foundation.', imageField: 'coverUrl', ogType: 'book', notFound,
  });
}

export default function Page() {
  return <BookReadPage />;
}
