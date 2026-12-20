import AdminShell from './AdminShell';
import { AuthContextProvider } from '@/context/AuthContext';

// Server layout: keeps the whole admin area out of search engines and
// gives every page a "<Page> | Admin" title.
export const metadata = {
  title: { default: 'Admin | Al-Asad Education Foundation', template: '%s | Admin' },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function AdminLayout({ children }) {
  return (
    <AuthContextProvider>
      <AdminShell>{children}</AdminShell>
    </AuthContextProvider>
  );
}
