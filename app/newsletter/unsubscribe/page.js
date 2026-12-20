import { Suspense } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import UnsubscribeClient from './UnsubscribeClient';

export const metadata = {
  title: 'Unsubscribe | Al-Asad Education Foundation',
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <main className="flex-grow flex items-center justify-center px-6 py-24">
        <Suspense fallback={null}><UnsubscribeClient /></Suspense>
      </main>
      <Footer />
    </div>
  );
}
