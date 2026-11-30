import LegalPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Terms & Policies',
  description: 'Terms of use, privacy and donation policies of Al-Asad Education Foundation.',
  path: '/terms-and-policies',
});

export default function Page() {
  return <LegalPage />;
}
