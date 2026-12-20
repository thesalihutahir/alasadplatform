import { notFound } from 'next/navigation';
import PodcastPlayClientPage from './ClientPage';
import { getDocForMeta, absoluteImage, SITE_URL, getInitialItem } from '@/lib/seo';

import JsonLd from '@/components/JsonLd';
import { podcastLd } from '@/lib/structuredData';

export const runtime = 'nodejs';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const result = await getDocForMeta('podcasts', id);

  if (result.state === 'missing') notFound();
  if (result.state === 'error') return { title: 'Al-Asad Education Foundation' };

  const data = result.data;
  const title = data.title || 'Podcast Episode';
  const description = data.description || 'Listen to this podcast episode.';
  const image = absoluteImage(data.thumbnail);
  const url = `${SITE_URL}/media/podcasts/play/${id}`;

  return {
    title: `${title} | Al-Asad Education Foundation`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: 'Al-Asad Education Foundation',
      images: [{ url: image }],
      type: 'website',
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function Page({ params }) {
  const { id } = await params;
  // Loaded on the server (shared with generateMetadata) so the content is in the HTML.
  const initial = await getInitialItem('podcasts', id);
  return (
    <>
      <JsonLd data={podcastLd(initial, id)} />
      <PodcastPlayClientPage initial={initial} />
    </>
  );
}
