// Single source of truth for the admin sidebar, page titles and route guards.
// Every item is visible to every administrator; `cap` decides whether the page
// can be used (the server and security rules enforce the same thing).
import {
  BookOpenText, Building2, Quote,
  LayoutDashboard, FileText, BookOpen, CalendarDays, Book, Image as ImageIcon, Video, Mic, Radio,
  Mail, Users, Handshake, MessageSquare, Heart, Home, Phone, UserCog, Crown, Power, BarChart3,
  ShieldCheck, Activity, Trash2, HardDrive, User, Newspaper, BellRing,
} from 'lucide-react';

export const NAV_GROUPS = [
  { label: 'Overview', items: [
    { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  ] },
  { label: 'Content', items: [
    { name: 'Articles & Publications', href: '/admin/blogs', icon: FileText },
    { name: 'Programs', href: '/admin/programs', icon: BookOpen },
    { name: 'Events', href: '/admin/events', icon: CalendarDays },
    { name: 'eBooks', href: '/admin/ebooks', icon: Book },
    { name: 'Photo Gallery', href: '/admin/gallery', icon: ImageIcon },
  ] },
  { label: 'Media Library', items: [
    { name: 'Video Library', href: '/admin/videos', icon: Video },
    { name: 'Audio Library', href: '/admin/audios', icon: Mic },
    { name: 'Podcasts', href: '/admin/podcasts', icon: Radio },
  ] },
  { label: 'Engagement', items: [
    { name: 'Messages', href: '/admin/messages', icon: Mail, cap: 'inbox.read' },
    { name: 'Volunteers', href: '/admin/volunteers', icon: Users, cap: 'inbox.read' },
    { name: 'Partnerships', href: '/admin/partners', icon: Handshake, cap: 'inbox.read' },
    { name: 'Subscribers', href: '/admin/subscribers', icon: Newspaper, cap: 'inbox.read' },
    { name: 'Comments', href: '/admin/comments', icon: MessageSquare, cap: 'comments.moderate' },
    { name: 'App Notifications', href: '/admin/notifications', icon: BellRing, cap: 'push.send' },
  ] },
  { label: 'Finance', items: [
    { name: 'Donations', href: '/admin/donations', icon: Heart, cap: 'finance.read' },
  ] },
  { label: 'Website', items: [
    { name: 'Homepage', href: '/admin/settings/homepage', icon: Home, cap: 'settings.read' },
    { name: 'About & Mission', href: '/admin/settings/about', icon: BookOpenText, cap: 'settings.read' },
    { name: 'Chairman’s Message', href: '/admin/settings/chairman', icon: Quote, cap: 'settings.read' },
    { name: 'Partner Logos', href: '/admin/settings/partner-logos', icon: Building2, cap: 'settings.read' },
    { name: 'Contact & Social', href: '/admin/settings/contact', icon: Phone, cap: 'settings.read' },
    { name: 'Media Team', href: '/admin/settings/team', icon: UserCog, cap: 'directory.read' },
    { name: 'Leadership', href: '/admin/settings/leadership', icon: Crown, cap: 'directory.read' },
    { name: 'Site Status', href: '/admin/settings/site-status', icon: Power, cap: 'settings.read' },
    { name: 'Analytics', href: '/admin/settings/integrations', icon: BarChart3, cap: 'settings.read' },
  ] },
  { label: 'Administration', items: [
    { name: 'Admins & Roles', href: '/admin/settings/admin-users', icon: ShieldCheck, cap: 'admins.read' },
    { name: 'Activity Log', href: '/admin/audit', icon: Activity, cap: 'audit.own' },
    { name: 'Trash', href: '/admin/trash', icon: Trash2, cap: 'trash.restore' },
    { name: 'Storage Health', href: '/admin/storage', icon: HardDrive, cap: 'storage.health' },
  ] },
  { label: 'Account', items: [
    { name: 'My Profile', href: '/admin/profile', icon: User },
  ] },
];

export const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

/**
 * Capability needed to open a route. Matched in order; first match wins.
 * Anything not listed is open to every active administrator.
 */
export const ROUTE_GUARDS = [
  [/^\/admin\/settings\/(team|leadership)\/(edit|new)/, 'directory.write'],
  [/^\/admin\/settings\/(team|leadership)/, 'directory.read'],
  [/^\/admin\/settings\/admin-users/, 'admins.read'],
  [/^\/admin\/settings\/(homepage|about|chairman|partner-logos|contact|integrations|site-status)/, 'settings.read'],
  [/^\/admin\/subscribers\/newsletter/, 'newsletter.send'],
  [/^\/admin\/donations/, 'finance.read'],
  [/^\/admin\/(messages|volunteers|partners|subscribers)/, 'inbox.read'],
  [/^\/admin\/storage/, 'storage.health'],
  [/^\/admin\/audit/, 'audit.own'],
  [/^\/admin\/trash/, 'trash.restore'],
  [/^\/admin\/comments/, 'comments.moderate'],
];

export function guardFor(pathname) {
  for (const [re, cap] of ROUTE_GUARDS) if (re.test(pathname)) return cap;
  return null;
}

const TITLES = [
  [/^\/admin\/dashboard/, 'Dashboard'], [/^\/admin\/blogs/, 'Articles & Publications'],
  [/^\/admin\/programs/, 'Programs'], [/^\/admin\/events/, 'Events'], [/^\/admin\/ebooks/, 'eBooks'],
  [/^\/admin\/gallery/, 'Photo Gallery'], [/^\/admin\/videos/, 'Video Library'], [/^\/admin\/audios/, 'Audio Library'],
  [/^\/admin\/podcasts/, 'Podcasts'], [/^\/admin\/messages/, 'Messages'], [/^\/admin\/volunteers/, 'Volunteers'],
  [/^\/admin\/partners/, 'Partnerships'], [/^\/admin\/subscribers/, 'Subscribers'], [/^\/admin\/comments/, 'Comments'], [/^\/admin\/notifications/, 'App Notifications'], [/^\/admin\/donations/, 'Donations'],
  [/^\/admin\/settings\/homepage/, 'Homepage'], [/^\/admin\/settings\/about/, 'About & Mission'], [/^\/admin\/settings\/chairman/, 'Chairman’s Message'], [/^\/admin\/settings\/partner-logos/, 'Partner Logos'], [/^\/admin\/settings\/contact/, 'Contact & Social'],
  [/^\/admin\/settings\/team/, 'Media Team'], [/^\/admin\/settings\/leadership/, 'Leadership'],
  [/^\/admin\/settings\/site-status/, 'Site Status'], [/^\/admin\/settings\/integrations/, 'Analytics'],
  [/^\/admin\/settings\/admin-users/, 'Admins & Roles'], [/^\/admin\/settings/, 'Settings'],
  [/^\/admin\/audit/, 'Activity Log'], [/^\/admin\/trash/, 'Trash'], [/^\/admin\/storage/, 'Storage Health'],
  [/^\/admin\/profile/, 'My Profile'],
];
export function titleFor(pathname) {
  for (const [re, t] of TITLES) if (re.test(pathname)) return t;
  return 'Admin';
}

/** Which Firestore collection an /admin/<section>/edit/<id> route edits (for version history). */
export const EDIT_ROUTE_COLLECTIONS = [
  [/^\/admin\/programs\/edit\//, 'programs'], [/^\/admin\/events\/edit\//, 'events'],
  [/^\/admin\/audios\/series\/edit\//, 'audio_series'], [/^\/admin\/audios\/edit\//, 'audios'],
  [/^\/admin\/videos\/playlists\/edit\//, 'video_playlists'], [/^\/admin\/videos\/edit\//, 'videos'],
  [/^\/admin\/podcasts\/shows\/edit\//, 'podcast_shows'], [/^\/admin\/podcasts\/edit\//, 'podcasts'],
  [/^\/admin\/ebooks\/collections\/edit\//, 'ebook_collections'], [/^\/admin\/ebooks\/edit\//, 'ebooks'],
  [/^\/admin\/gallery\/albums\/edit\//, 'gallery_albums'], [/^\/admin\/gallery\/photos\/edit\//, 'gallery_photos'],
];
