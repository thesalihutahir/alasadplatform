import { SITE_URL } from '@/lib/seo';

export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: ['/', '/api/video/'], disallow: ['/admin', '/api/', '/maintenance'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
