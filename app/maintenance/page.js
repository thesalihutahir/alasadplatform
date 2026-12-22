import Image from 'next/image';

export const metadata = {
  title: 'Be right back | Al-Asad Education Foundation',
  robots: { index: false, follow: false },
};

export default async function MaintenancePage({ searchParams }) {
  const { m } = await searchParams;
  const message = typeof m === 'string' && m.trim() ? m.slice(0, 400) : 'We are making improvements to our website and will be back shortly, in shaa Allah.';
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-brand-sand/20 px-6 text-center">
      <div className="mb-8 flex w-full max-w-md justify-end">
        <Image src="/headerlogo.svg" alt="Al-Asad Education Foundation" width={180} height={72} className="h-16 w-auto" priority />
      </div>
      <h1 className="font-agency text-5xl text-brand-brown-dark">We&apos;ll be right back</h1>
      <p className="mt-4 max-w-md text-brand-brown-dark/80">{message}</p>
      <p className="mt-8 text-xs uppercase tracking-widest text-brand-gold">Al-Asad Education Foundation</p>
    </main>
  );
}
