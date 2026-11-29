import AllCollectionsPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'eBook Collections',
  description: 'Browse eBooks grouped into curated collections.',
  path: '/media/ebooks/collections',
});

export default function Page() {
  return <AllCollectionsPage />;
}
