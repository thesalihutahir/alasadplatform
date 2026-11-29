import VolunteerPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Volunteer',
  description: 'Apply to volunteer with Al-Asad Education Foundation.',
  path: '/get-involved/volunteer',
});

export default function Page() {
  return <VolunteerPage />;
}
