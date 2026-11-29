import GetInvolvedPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Get Involved',
  description: 'Donate, volunteer or partner with Al-Asad Education Foundation.',
  path: '/get-involved',
});

export default function Page() {
  return <GetInvolvedPage />;
}
