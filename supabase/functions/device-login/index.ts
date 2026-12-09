// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: device-login
//
// "Sign in another device": a signed-in person asks for a one-time sign-in
// code for THEIR OWN account. add-device.html shows it as a QR code; the new
// device scans it, lands on login.html and trades the code for its own
// session. No email is sent. The code works once, and asking for a new one
// cancels the old one.
//
// The account is always the caller's (taken from their session), never a
// value sent in the request.
//
// Deploy with JWT verification ON (default): supabase functions deploy device-login

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return cors();
  try {
    const authHeader = req.headers.get('Authorization') || '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '');
    if (!jwt) return json({ error: 'not signed in' }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    const { data: caller, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !caller?.user?.email) return json({ error: 'invalid session' }, 401);

    const { data, error } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: caller.user.email,
    });
    const code = data?.properties?.hashed_token;
    if (error || !code) return json({ error: `could not make a code: ${error?.message || 'no code'}` }, 500);

    return json({ ok: true, code });
  } catch (e) {
    return json({ error: `unhandled: ${e.message}` }, 500);
  }
});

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
