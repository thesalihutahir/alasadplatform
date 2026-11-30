import { redirect } from 'next/navigation';

// The old "Security" settings page held switches that did nothing. Its useful parts
// (maintenance mode) now live under Site Status; this keeps old bookmarks working.
export default function SecurityRedirect() {
  redirect('/admin/settings/site-status');
}
