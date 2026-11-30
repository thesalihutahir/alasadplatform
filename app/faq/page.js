import FAQPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Frequently Asked Questions',
  description: 'Answers to common questions about Al-Asad Education Foundation, our programs, donations and volunteering.',
  path: '/faq',
});

export default function Page() {
  return <FAQPage />;
}
