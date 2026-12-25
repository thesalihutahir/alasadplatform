/** @type {import('next').NextConfig} */

// Content-Security-Policy is sent in REPORT-ONLY mode first: browsers log any
// violation in the console but block nothing. Once the live site shows no
// unexpected reports, rename the header to "Content-Security-Policy" to enforce it.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.youtube.com https://s.ytimg.com https://js.paystack.co https://www.googletagmanager.com https://connect.facebook.net https://apis.google.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://paystack.com https://*.paystack.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: https://firebasestorage.googleapis.com https://storage.googleapis.com https://*.r2.cloudflarestorage.com https://*.fbcdn.net",
  "connect-src 'self' https://*.fbcdn.net https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://firebasestorage.googleapis.com https://api.paystack.co https://countriesnow.space https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://www.facebook.com https://*.r2.cloudflarestorage.com",
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://checkout.paystack.com https://*.paystack.co https://*.paystack.com https://www.google.com https://maps.google.com https://*.firebaseapp.com https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

// The installable apps (Flutter web) for iPhone: the public app at /app/ and the Admin app at /admin-app/.
// Each is a Cloudflare Pages project on the foundation's account, shown here under our own address.
// OFF until the hosting has WEB_APP_ORIGIN / WEB_ADMIN_APP_ORIGIN (for example https://aef-app.pages.dev), set only
// after the Pages project exists on the foundation's account and its address is confirmed: an address nobody owns
// could otherwise be taken by someone else and shown on our own domain.
const pagesOrigin = (v) => (/^https:\/\/[a-z0-9-]+\.pages\.dev$/.test((v || '').trim()) ? v.trim() : '');
const WEB_APPS = [
  { path: 'app', origin: pagesOrigin(process.env.WEB_APP_ORIGIN) },
  { path: 'admin-app', origin: pagesOrigin(process.env.WEB_ADMIN_APP_ORIGIN) },
].filter((a) => a.origin);
// Their headers (content policy, no-cache for index.html and sw.js) come from each Pages project's _headers file:
// Next does not add its own headers to pages it fetches from another address.

const SECURITY_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.paystack.com")' },
  { key: 'Content-Security-Policy-Report-Only', value: CSP },
];

const nextConfig = {
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "firebasestorage.googleapis.com", 
            },
            {
                protocol: "https",
                hostname: "img.clerk.com", 
            },
            {
                protocol: "https",
                hostname: "img.youtube.com",
            }
        ],
    },
    typescript: {
        ignoreBuildErrors: true,
    },
    poweredByHeader: false,
    // /app/ and /admin-app/ must keep their trailing slash (the apps live under it); every other
    // page still loses it, as before, through the redirect below.
    skipTrailingSlashRedirect: true,
    // Live broadcasts are watched in the app only (owner, 22 Dec 2026). The app's "We are live"
    // notification opens /live inside the app; on the website that address goes home.
    async redirects() {
        return [
            { source: '/live', destination: '/', permanent: false },
            { source: '/:path((?!app/$|admin-app/).+)/', destination: '/:path', permanent: true },
        ];
    },
    async rewrites() {
        return WEB_APPS.flatMap(({ path, origin }) => [
            { source: `/${path}`, destination: `${origin}/${path}/` }, // also matches /app/
            { source: `/${path}/:rest+`, destination: `${origin}/${path}/:rest+` },
        ]);
    },
    async headers() {
        return [{ source: '/:path*', headers: SECURITY_HEADERS }];
    },
};

module.exports = nextConfig;
