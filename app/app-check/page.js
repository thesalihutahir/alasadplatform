import AppCheck from './AppCheck';

export const metadata = { title: 'Check', robots: { index: false, follow: false } };

// Spam check page for the Al-Asad apps: shows only Cloudflare's Turnstile check and hands the token to the app.
export default function Page() {
  return <AppCheck />;
}
