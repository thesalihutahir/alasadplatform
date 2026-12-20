"use client";

// Last-resort error screen when the root layout itself fails. It must render its
// own <html> and <body>, and cannot rely on the site's CSS, so styles are inline.
export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#fff', color: '#432e16' }}>
        <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
          <div style={{ maxWidth: 480 }}>
            <h1 style={{ fontSize: 28, marginBottom: 12 }}>Al-Asad Education Foundation</h1>
            <p style={{ color: '#555', marginBottom: 24 }}>The website hit an unexpected problem. Please try again in a moment.</p>
            <button type="button" onClick={() => reset()} style={{ padding: '12px 28px', borderRadius: 999, border: 0, background: '#432e16', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Try again</button>
          </div>
        </main>
      </body>
    </html>
  );
}
