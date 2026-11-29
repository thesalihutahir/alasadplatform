import AboutPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'About Us',
  description: 'Learn about Al-Asad Education Foundation: our mission, history, leadership and the communities we serve.',
  path: '/about',
});

export default function Page() {
  return <AboutPage />;
}
