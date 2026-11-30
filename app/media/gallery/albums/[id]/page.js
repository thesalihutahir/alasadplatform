import { notFound } from 'next/navigation';
import ViewAlbumPage from './ClientPage';
import { detailMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'gallery_albums', id, urlPath: '/media/gallery/albums', suffix: 'Al-Asad Photo Gallery',
    fallbackDescription: 'Photos from Al-Asad Education Foundation.', imageField: 'cover', ogType: 'website', notFound,
  });
}

export default function Page() {
  return <ViewAlbumPage />;
}
