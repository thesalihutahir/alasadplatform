import { notFound } from 'next/navigation';
import BlogPostPage from './ClientPage';
import { articleMetadata, findPost } from '@/lib/seo';

import JsonLd from '@/components/JsonLd';
import { postLd } from '@/lib/structuredData';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return articleMetadata(id, notFound);
}

export default async function Page({ params }) {
  const { id } = await params;
  const initial = await findPost(id);
  return (
    <>
      <JsonLd data={postLd(initial, id)} />
      <BlogPostPage initial={initial} />
    </>
  );
}
