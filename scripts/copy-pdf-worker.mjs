// Copies the pdf.js worker into /public so the reader loads it from our own domain
// (no third-party CDN). The legacy build carries polyfills for older phone browsers.
// Runs automatically before `next dev` and `next build`; the copy is git-ignored.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
// Resolve the pdfjs-dist copy that react-pdf itself uses, so versions always match.
const reactPdfDir = path.dirname(require.resolve('react-pdf/package.json'));
const pdfjsDir = path.dirname(require.resolve('pdfjs-dist/package.json', { paths: [reactPdfDir] }));
const src = path.join(pdfjsDir, 'legacy', 'build', 'pdf.worker.min.mjs');
const outDir = path.join(process.cwd(), 'public', 'pdfjs');
mkdirSync(outDir, { recursive: true });
copyFileSync(src, path.join(outDir, 'pdf.worker.min.mjs'));
console.log(`pdf.js worker copied from ${path.relative(process.cwd(), src)}`);
