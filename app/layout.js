import "./globals.css";
import { ModalProvider } from "@/context/ModalContext";
import SiteExtras from "@/components/SiteExtras";
import { SITE_URL, SITE_NAME, FALLBACK_IMAGE } from "@/lib/seo";

const DESCRIPTION = "Transforming education through Qur'an values and community empowerment.";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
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
  "@type": "EducationalOrganization",
  name: SITE_NAME,
  url: SITE_URL,
  description: DESCRIPTION,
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
