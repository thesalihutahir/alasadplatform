"use client";

import { useCallback, useState } from 'react';
import Turnstile from '@/components/Turnstile';

/**
 * Spam protection for public forms: a hidden "website" field that only bots fill,
 * plus Cloudflare Turnstile when it is configured.
 *   const guard = useFormGuard();
 *   <form>… {guard.element} …</form>
 *   submitPublicForm(name, data, guard.extras()); then guard.reset();
 */
export function useFormGuard() {
  const [token, setToken] = useState(null);
  const [website, setWebsite] = useState('');
  const [resetKey, setResetKey] = useState(0);

  const reset = useCallback(() => { setToken(null); setWebsite(''); setResetKey((k) => k + 1); }, []);
  const extras = useCallback(() => ({ turnstileToken: token, website }), [token, website]);

  const element = (
    <>
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
      </div>
      <Turnstile onToken={setToken} resetKey={resetKey} />
    </>
  );
  return { element, extras, reset };
}
