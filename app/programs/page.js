import ProgramsPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Our Programs',
  description: 'Educational support, community development and training programs run by Al-Asad Education Foundation.',
  path: '/programs',
});

export default function Page() {
  return <ProgramsPage />;
}
