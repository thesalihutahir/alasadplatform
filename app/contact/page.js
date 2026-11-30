import ContactPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Contact Us',
  description: 'Get in touch with Al-Asad Education Foundation: our address, phone numbers, email and team.',
  path: '/contact',
});

export default function Page() {
  return <ContactPage />;
}
