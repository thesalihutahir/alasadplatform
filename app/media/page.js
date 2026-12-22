import HomePage from '../HomeClient';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Media Library',
  description: 'Videos, audio lectures, podcasts, eBooks and photo galleries from Al-Asad Education Foundation.',
  path: '/media',
});

export default function Page() {
  return <HomePage variant="media" />;
}
