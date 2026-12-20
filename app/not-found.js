import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'Page not found | Al-Asad Education Foundation',
  robots: { index: false },
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <main className="flex-grow flex items-center justify-center px-6 py-24">
        <div className="max-w-lg text-center">
          <p className="text-brand-gold text-xs font-bold tracking-[0.2em] uppercase mb-4">Error 404</p>
          <h1 className="font-agency text-4xl md:text-5xl text-brand-brown-dark mb-4">We couldn&apos;t find that page</h1>
          <p className="font-lato text-gray-600 mb-10">
            The page may have moved, or the link may be incomplete. You can return home or browse our media library.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/" className="px-8 py-3 rounded-full bg-brand-brown-dark text-white font-bold text-sm uppercase tracking-wider hover:bg-brand-gold transition-colors">Go home</Link>
            <Link href="/media" className="px-8 py-3 rounded-full border border-brand-brown-dark text-brand-brown-dark font-bold text-sm uppercase tracking-wider hover:bg-brand-brown-dark hover:text-white transition-colors">Browse media</Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
