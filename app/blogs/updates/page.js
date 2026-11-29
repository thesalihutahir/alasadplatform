import UpdatesPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'News & Updates',
  description: 'The latest news and updates from Al-Asad Education Foundation.',
  path: '/blogs/updates',
});

export default function Page() {
  return <UpdatesPage />;
}
