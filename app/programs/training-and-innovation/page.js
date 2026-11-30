import TrainingInnovationPage from './ClientPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Training & Innovation Programs',
  description: 'Skills training and innovation programs for young people.',
  path: '/programs/training-and-innovation',
});

export default function Page() {
  return <TrainingInnovationPage />;
}
