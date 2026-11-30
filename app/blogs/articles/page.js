import ArticlesPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Articles',
  description: 'Read articles on Qur’anic education, Islamic learning and community development.',
  path: '/blogs/articles',
});

export default function Page() {
  return <ArticlesPage />;
}
