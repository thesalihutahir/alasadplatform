import { notFound } from 'next/navigation';
import ProgramDetailsPage from './ClientPage';
import { detailMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'programs', id, urlPath: '/programs', suffix: 'Al-Asad Programs',
    fallbackDescription: 'Learn about this program from Al-Asad Education Foundation.', imageField: 'coverImage', ogType: 'article', notFound,
  });
}

export default function Page() {
  return <ProgramDetailsPage />;
}
