// Web app manifest: lets phones "Add to Home Screen" with the right name, icon and colours.
export default function manifest() {
  return {
    name: 'Al-Asad Education Foundation',
    short_name: 'Al-Asad',
    description: 'Education, community development and Islamic learning: lectures, articles, programmes and ways to help.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F8F6F2',
    theme_color: '#432e16',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
