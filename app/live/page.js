import LivePage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Live',
  description: 'Watch Al-Asad Education Foundation live: lectures and programmes broadcast on our Facebook Page.',
  path: '/live',
});

export default function Page() {
  return <LivePage />;
}
