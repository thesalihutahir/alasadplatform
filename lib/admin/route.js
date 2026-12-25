import { NextResponse } from 'next/server';
import { realDeps } from './deps';
import { authenticate, requireCapability } from './auth';
import { requestContext } from './audit';
import { ApiError } from './errors';
import { ValidationError } from './sanitize';
import { secondStepStatus, secondStepError } from './secondStep';

const MAX_BODY = 1_500_000;

export async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new ApiError(413, 'too_large', 'That request is too large.');
  try { return text ? JSON.parse(text) : {}; } catch { throw new ApiError(400, 'bad_json', 'Invalid request.'); }
}

/**
 * Standard wrapper for admin API routes: verifies the caller, applies the
 * capability / recent-login requirements, runs the handler, and converts
 * errors into safe JSON responses.
 */
// secondStep: 'enforce' (default) refuses a Super Admin without a trusted device when two-step sign-in is on;
// 'report' lets the request through and tells the handler; 'skip' is for the code routes themselves.
export async function adminRoute(request, { capability, recentAuth = false, allowInvited = false, primaryOnly = false, secondStep = 'enforce' } = {}, handler) {
  try {
    const deps = realDeps();
    const ctx = requestContext(request);
    const { caller, decoded } = await authenticate(deps, request, { allowInvited, recentAuth, ctx });
    if (primaryOnly && !caller.isPrimary) {
      throw new ApiError(403, 'primary_only', 'Only the primary Super Admin can do this.');
    }
    const step = secondStep === 'skip' ? { required: false, ok: true } : await secondStepStatus(deps, caller, request);
    if (secondStep === 'enforce' && step.required && !step.ok) throw secondStepError();
    if (capability) await requireCapability(deps, caller, capability, ctx);
    const result = await handler({ deps, caller, decoded, ctx, secondStep: step });
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}

export function errorResponse(err) {
  if (err instanceof ApiError) {
    return NextResponse.json({ ok: false, code: err.code, error: err.message, ...(err.extra || {}) }, { status: err.status });
  }
  if (err instanceof ValidationError) {
    return NextResponse.json({ ok: false, code: 'invalid', error: err.message }, { status: 400 });
  }
  console.error('Admin API error:', err);
  return NextResponse.json({ ok: false, code: 'server_error', error: 'Something went wrong on our side. Please try again.' }, { status: 500 });
}
