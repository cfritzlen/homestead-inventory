// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: device-pair
//
// "Sign in with my phone", for a device that is hard to type on (the kiosk).
//
//   start   (kiosk, not signed in)  { action:'start', secret_hash }
//           -> { id }                the kiosk shows `id` as a QR code
//   approve (phone, signed in)      { action:'approve', id }
//           makes a one-time sign-in code for the PHONE'S OWN account and
//           parks it on the row
//   claim   (kiosk, not signed in)  { action:'claim', id, secret }
//           -> { pending:true } or { code }   the kiosk trades `code` for a session
//
// The QR code only carries `id`. The sign-in code is handed over only to the
// device that knows the secret whose hash it sent at the start, so someone
// who merely sees or photographs the QR code cannot collect it. A row lasts
// five minutes and is deleted the moment it is claimed.
//
// Deploy with JWT verification OFF (the kiosk has no session yet):
//   supabase functions deploy device-pair --no-verify-jwt

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const LIFE_MS = 5 * 60 * 1000;
const MAX_WAITING = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX64 = /^[0-9a-f]{64}$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return cors();
  try {
    const body = await req.json().catch(() => ({}));
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    const cutoff = new Date(Date.now() - LIFE_MS).toISOString();

    if (body.action === 'start') {
      if (!HEX64.test(body.secret_hash || '')) return json({ error: 'bad request' }, 400);
      await admin.from('device_pairings').delete().lt('created_at', cutoff);
      const { count } = await admin.from('device_pairings').select('id', { count: 'exact', head: true });
      if ((count || 0) >= MAX_WAITING) return json({ error: 'too many sign-ins waiting, try again in a few minutes' }, 429);
      const { data, error } = await admin.from('device_pairings').insert({ secret_hash: body.secret_hash }).select('id').single();
      if (error || !data) return json({ error: 'could not start' }, 500);
      return json({ ok: true, id: data.id });
    }

    if (!UUID.test(body.id || '')) return json({ error: 'bad request' }, 400);

    if (body.action === 'approve') {
      const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const { data: caller, error: userErr } = await admin.auth.getUser(jwt);
      if (userErr || !caller?.user?.email) return json({ error: 'not signed in' }, 401);
      const { data: row } = await admin.from('device_pairings').select('id,token_hash').eq('id', body.id).gt('created_at', cutoff).maybeSingle();
      if (!row) return json({ error: 'expired' }, 410);
      if (row.token_hash) return json({ error: 'already approved' }, 409);
      // The account is always the caller's own, never a value from the request.
      const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email: caller.user.email });
      const code = data?.properties?.hashed_token;
      if (error || !code) return json({ error: 'could not make a code' }, 500);
      const { error: upErr } = await admin.from('device_pairings').update({ token_hash: code }).eq('id', body.id).is('token_hash', null);
      if (upErr) return json({ error: 'could not approve' }, 500);
      return json({ ok: true });
    }

    if (body.action === 'claim') {
      const hash = await sha256(String(body.secret || ''));
      const { data: row } = await admin.from('device_pairings').select('id,token_hash').eq('id', body.id).eq('secret_hash', hash).gt('created_at', cutoff).maybeSingle();
      if (!row) return json({ error: 'expired' }, 410);
      if (!row.token_hash) return json({ ok: true, pending: true });
      await admin.from('device_pairings').delete().eq('id', body.id);
      return json({ ok: true, code: row.token_hash });
    }

    return json({ error: 'bad request' }, 400);
  } catch (e) {
    return json({ error: `unhandled: ${e.message}` }, 500);
  }
});

async function sha256(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}
function cors() { return new Response(null, { status: 204, headers: corsHeaders() }); }
function json(obj: any, status = 200) {
  return new Response(JSON.stringify(obj), {
    status, headers: { 'Content-Type': 'application/json', ...corsHeaders() },
  });
}
