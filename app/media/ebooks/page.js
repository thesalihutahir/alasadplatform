import EbooksPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'eBooks',
  description: 'Read and download Islamic and educational eBooks.',
  path: '/media/ebooks',
});

export default function Page() {
  return <EbooksPage />;
}
