import { notFound } from 'next/navigation';
import DonateFundPage from './ClientPage';
import { detailMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return detailMetadata({
    collection: 'donation_funds', id, urlPath: '/get-involved/donate', suffix: 'Donate | Al-Asad Education Foundation',
    fallbackDescription: 'Support this cause with a donation.', imageField: 'cover', ogType: 'website', notFound,
  });
}

export default function Page() {
  return <DonateFundPage />;
}
