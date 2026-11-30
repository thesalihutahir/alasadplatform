import { notFound } from 'next/navigation';
import ViewCollectionPage from './ClientPage';
import { detailMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'ebook_collections', id, urlPath: '/media/ebooks/collections', suffix: 'Al-Asad eBook Collections',
    fallbackDescription: 'Browse this eBook collection.', imageField: 'cover', ogType: 'website', notFound,
  });
}

export default function Page() {
  return <ViewCollectionPage />;
}
