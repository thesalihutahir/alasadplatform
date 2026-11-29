import EducationalSupportPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Educational Support Programs',
  description: 'Programs supporting students, teachers and schools.',
  path: '/programs/educational-support',
});

export default function Page() {
  return <EducationalSupportPage />;
}
