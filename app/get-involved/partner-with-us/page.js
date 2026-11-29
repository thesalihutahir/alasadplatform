import PartnerPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Partner With Us',
  description: 'Partner with Al-Asad Education Foundation to expand access to education.',
  path: '/get-involved/partner-with-us',
});

export default function Page() {
  return <PartnerPage />;
}
