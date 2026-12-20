import "./globals.css";
import { ModalProvider } from "@/context/ModalContext";
import SiteExtras from "@/components/SiteExtras";
import { SITE_URL, SITE_NAME, FALLBACK_IMAGE } from "@/lib/seo";

const DESCRIPTION = "Transforming education through Qur'an values and community empowerment.";

// Search Console / Bing Webmaster verification codes, set in Vercel when the owner verifies the site.
const VERIFICATION = {
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
  ...(process.env.BING_SITE_VERIFICATION ? { other: { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } } : {}),
};

export const metadata = {
  ...(Object.keys(VERIFICATION).length ? { verification: VERIFICATION } : {}),
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: DESCRIPTION,
  openGraph: {
    title: SITE_NAME,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [{ url: FALLBACK_IMAGE }],
    type: "website",
    locale: "en_NG",
  },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: DESCRIPTION, images: [FALLBACK_IMAGE] },
};

// Organisation details for search engines (schema.org JSON-LD).
const ORGANIZATION_LD = {
  "@context": "https://schema.org",
  "@type": ["EducationalOrganization", "NGO"],
  name: SITE_NAME,
  alternateName: "مؤسسة الأسد التعليمية",
  url: SITE_URL,
  logo: `${SITE_URL}/icon-512.png`,
  description: DESCRIPTION,
  email: "info@alasadfoundation.org",
  sameAs: ["https://www.tiktok.com/@alasad_tv"],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-lato text-brand-brown-dark bg-brand-sand/10 antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_LD) }}
        />
        {/* The admin AuthContextProvider lives in app/admin/layout.js, so public
            visitors never download or start Firebase Auth. */}
        <ModalProvider>
          {children}
          <SiteExtras />
        </ModalProvider>
      </body>
    </html>
  );
}
