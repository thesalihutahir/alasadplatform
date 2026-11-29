import { notFound } from 'next/navigation';
import BlogPostPage from './ClientPage';
import { articleMetadata } from '@/lib/seo';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return articleMetadata(id, notFound);
}

export default function Page() {
  return <BlogPostPage />;
}
