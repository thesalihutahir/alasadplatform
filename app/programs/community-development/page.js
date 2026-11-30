import CommunityDevelopmentPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Community Development Programs',
  description: 'Programs improving livelihoods and community wellbeing.',
  path: '/programs/community-development',
});

export default function Page() {
  return <CommunityDevelopmentPage />;
}
