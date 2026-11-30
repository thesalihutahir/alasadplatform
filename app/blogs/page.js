import BlogsPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Articles & Publications',
  description: 'Articles, news updates and research from Al-Asad Education Foundation.',
  path: '/blogs',
});

export default function Page() {
  return <BlogsPage />;
}
