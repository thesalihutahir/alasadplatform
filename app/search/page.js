import { Suspense } from 'react';
import SearchClient from './SearchClient';
import { pageMeta } from '@/lib/seo';

export const metadata = {
    ...pageMeta({ title: 'Search', description: 'Search lectures, videos, podcasts, eBooks, articles and programs from Al-Asad Education Foundation.', path: '/search' }),
    robots: { index: false, follow: true },
};

export default function Page() {
    return (
        <Suspense fallback={null}>
            <SearchClient />
        </Suspense>
    );
}
