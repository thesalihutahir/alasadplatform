import { adminRoute } from '@/lib/admin/route';
import { relayStatus } from '@/lib/live/service';
import { relayConfigured, makeRelay } from '@/lib/live/relay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Relay mode: { available, connected, outputs: [{uid, enabled}] }.
export async function GET(request) {
  const relay = relayConfigured() ? makeRelay() : null;
  return adminRoute(request, {}, async ({ deps, caller }) => relayStatus({ ...deps, relay }, caller));
}
