import ResearchPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Research & Publications',
  description: 'Research papers and publications from Al-Asad Education Foundation.',
  path: '/blogs/research-and-publications',
});

export default function Page() {
  return <ResearchPage />;
}
