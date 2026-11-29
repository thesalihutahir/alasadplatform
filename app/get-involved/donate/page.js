import DonateOverviewPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Donate',
  description: 'Support Qur’anic education and community projects with a donation.',
  path: '/get-involved/donate',
});

export default function Page() {
  return <DonateOverviewPage />;
}
