// Porchlight: the one door the picture frame uses.
//
// Mama K's frame is not a family member and holds no sign-in. It holds one long
// random key, made on the frame itself. It sends that key here in the x-frame-key
// header; this function scrambles it (sha-256) and looks for the match in
// public.porch_frames (migration 039). A match names the household, and from then
// on every answer is for that household only.
//
// What the frame may ask (POST, JSON body { action, ... }), and nothing else:
//   waiting                      messages for the porch that are due and unopened, and
//                                any play the family pressed for her porch (see PLAY)
//   letters                      the ones she has opened, newest first
//   media    { paths }           short-lived links to photos, voice notes, videos,
//                                recordings of the paper (this household's files only)
//   landed   { id }              the cardinal reached the railing
//   opened   { id }              she opened it
//   hello    { replyTo }         she sends the cardinal back with a plain hello
//   voiceStart                   where to put a voice reply (a one-time upload link)
//   voiceDone { id, replyTo, seconds }   the reply is uploaded: send it
//   press                        the newest papers
//   calendar | calendarAdd { item } | calendarRemove { id }
//   checkin  { report }          how the frame is; answers with the porch page it should
//                                show and at most one errand (reload, restart, back)
//
// It cannot run a query of its own, read another table, or reach another family's
// rows. It cannot ask for a paper to be written or recorded (those cost money and
// stay with signed-in family members).
//
// Deployed with --no-verify-jwt: the frame has no Supabase sign-in to show at the
// door, so this function checks the frame's key itself.
//
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY — auto-provided.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const BUCKET = 'porch';
const HER_NAME = 'Mama K';
const LINK_SECONDS = 300;      // how long a link to a photo or recording works
const MAX_PATHS = 40;

const supa = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-frame-key',
};
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

async function sha256(text: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
const VERSION = /^[A-Za-z0-9._-]{1,40}$/;       // the name of a porch page version

// ---- playing with her porch from a family phone ----
// A family member's phone puts a small file in {household}/frame/play/ naming one thing
// for the porch to do (cardinal.html). The frame is handed those names with its next
// look for messages, and the files are removed so each happens once. Only the names in
// PLAY are passed on, and only if pressed in the last three minutes: a press made while
// the frame was off does not play out hours later.
const PLAY: Record<string, string[]> = {
  yeti: ['pat', 'patrol', 'home', 'sit', 'stretch', 'nap', 'shake', 'rest'],
  blue: ['visit', 'treats'],
  visitor: ['ducks', 'geese', 'hen', 'deer', 'heron', 'juncos', 'woodsman'],
  time: ['now', 'dawn', 'noon', 'dusk', 'night'],
  season: ['now', 'winter', 'thaw', 'spring', 'summer', 'autumn', 'latefall'],
  weather: ['now', 'clear', 'partly', 'overcast', 'mist', 'rain', 'storm', 'snow'],
};
async function plays(hh: string) {
  const out: { do: string; what: string }[] = [];
  try {
    const folder = `${hh}/frame/play`;
    const { data: files } = await supa.storage.from(BUCKET).list(folder, { limit: 20, sortBy: { column: 'name', order: 'asc' } });
    const names = (files || []).filter((f) => f.name.endsWith('.json')).map((f) => `${folder}/${f.name}`);
    if (!names.length) return out;
    for (const path of names.slice(0, 6)) {
      const { data: file } = await supa.storage.from(BUCKET).download(path);
      if (!file) continue;
      try {
        const c = JSON.parse(await file.text());
        const fresh = Date.now() - new Date(c.at).getTime() < 3 * 60 * 1000;
        if (fresh && PLAY[c.do]?.includes(c.what)) out.push({ do: c.do, what: c.what });
      } catch (_) { /* not a play note: just removed */ }
    }
    await supa.storage.from(BUCKET).remove(names);
  } catch (e) { console.error('porch-frame plays', e); }
  return out;
}

const MESSAGE ='id,direction,from_name,body,photos,voice_path,voice_seconds,video_path,video_seconds,reply_to,deliver_at,created_at,landed_at,opened_at';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  try {
    // ---- who is asking ----
    const key = req.headers.get('x-frame-key') || '';
    if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: 'no frame key' }, 401);
    const { data: frame } = await supa.from('porch_frames').select('id, household_id, last_seen_at')
      .eq('key_hash', await sha256(key)).is('revoked_at', null).maybeSingle();
    if (!frame) return json({ error: 'this frame is not known' }, 401);
    const hh: string = frame.household_id;
    // note the visit, at most every five minutes
    if (!frame.last_seen_at || Date.now() - new Date(frame.last_seen_at).getTime() > 5 * 60 * 1000) {
      await supa.from('porch_frames').update({ last_seen_at: new Date().toISOString() }).eq('id', frame.id);
    }

    let body: any = {};
    try { body = await req.json(); } catch (_) { /* empty body */ }
    const messages = () => supa.from('porch_messages');
    const mine = (path: unknown) => typeof path === 'string' && path.startsWith(hh + '/') && !path.includes('..');

    switch (body.action) {
      case 'waiting': {
        const { data, error } = await messages().select(MESSAGE).eq('household_id', hh).eq('direction', 'to_porch')
          .is('opened_at', null).lte('deliver_at', new Date().toISOString()).order('created_at', { ascending: true }).limit(10);
        if (error) throw error;
        return json({ rows: data || [], play: await plays(hh) });
      }
      case 'letters': {
        const { data, error } = await messages().select(MESSAGE).eq('household_id', hh).eq('direction', 'to_porch')
          .not('opened_at', 'is', null).order('created_at', { ascending: false }).limit(50);
        if (error) throw error;
        return json({ rows: data || [] });
      }
      case 'media': {
        const paths = (Array.isArray(body.paths) ? body.paths : []).filter(mine).slice(0, MAX_PATHS);
        const urls: Record<string, string> = {};
        if (paths.length) {
          const { data, error } = await supa.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS);
          if (error) throw error;
          for (const d of data || []) if (d.path && d.signedUrl) urls[d.path] = d.signedUrl;
        }
        return json({ urls });
      }
      case 'landed':
      case 'opened': {
        if (!isId(body.id)) return json({ error: 'which message?' }, 400);
        const column = body.action === 'landed' ? 'landed_at' : 'opened_at';
        const { error } = await messages().update({ [column]: new Date().toISOString() })
          .eq('id', body.id).eq('household_id', hh).eq('direction', 'to_porch').is(column, null);
        if (error) throw error;
        return json({ ok: true });
      }
      case 'hello': {
        const { error } = await messages().insert({ household_id: hh, direction: 'from_porch', from_name: HER_NAME,
          reply_to: isId(body.replyTo) ? body.replyTo : null });
        if (error) throw error;
        return json({ ok: true });
      }
      case 'voiceStart': {
        const id = crypto.randomUUID(), path = `${hh}/${id}/voice.wav`;
        const { data, error } = await supa.storage.from(BUCKET).createSignedUploadUrl(path);
        if (error || !data) throw error || new Error('no upload link');
        return json({ id, url: data.signedUrl });
      }
      case 'voiceDone': {
        if (!isId(body.id)) return json({ error: 'which reply?' }, 400);
        const folder = `${hh}/${body.id}`, path = `${folder}/voice.wav`;
        const { data: files } = await supa.storage.from(BUCKET).list(folder, { limit: 5 });
        if (!(files || []).some((f) => f.name === 'voice.wav')) return json({ error: 'the recording did not arrive' }, 400);
        const seconds = Number(body.seconds);
        const { error } = await messages().insert({ id: body.id, household_id: hh, direction: 'from_porch', from_name: HER_NAME,
          reply_to: isId(body.replyTo) ? body.replyTo : null, voice_path: path,
          voice_seconds: seconds > 0 && seconds < 600 ? seconds : null });
        if (error) { await supa.storage.from(BUCKET).remove([path]); throw error; }
        return json({ ok: true });
      }
      // What she says, written down, for the calendar's "add to this day": the frame sends
      // a few seconds of her voice, ElevenLabs writes the words, and the recording is thrown
      // away at once. Nothing is kept: only the words go back to the frame.
      case 'sayStart': {
        const id = crypto.randomUUID();
        const { data, error } = await supa.storage.from(BUCKET).createSignedUploadUrl(`${hh}/frame/say/${id}.wav`);
        if (error || !data) throw error || new Error('no upload link');
        return json({ id, url: data.signedUrl });
      }
      case 'sayDone': {
        if (!isId(body.id)) return json({ error: 'which recording?' }, 400);
        const key = Deno.env.get('ELEVENLABS_API_KEY') || '';
        const path = `${hh}/frame/say/${body.id}.wav`;
        const { data: wav, error } = await supa.storage.from(BUCKET).download(path);
        await supa.storage.from(BUCKET).remove([path]);
        if (error || !wav) return json({ error: 'the recording did not arrive' }, 400);
        if (!key) return json({ error: 'no ELEVENLABS_API_KEY' }, 500);
        const long = body.long === true;                     // a page for her notebook, not a calendar line
        if (wav.size < 2000 || wav.size > (long ? 12_000_000 : 3_000_000)) return json({ text: '' });   // nothing, or far more than was asked for
        const form = new FormData();
        form.append('model_id', 'scribe_v2');
        form.append('language_code', 'eng');
        form.append('tag_audio_events', 'false');
        form.append('file', new File([wav], 'say.wav', { type: 'audio/wav' }));
        const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': key }, body: form });
        if (!res.ok) { console.error('speech-to-text', res.status, (await res.text()).slice(0, 300)); return json({ error: 'the words could not be written just now' }, 502); }
        const heard = await res.json();
        // tidy for a calendar line: no sounds in brackets, one line, no full stop, a capital to start
        let text = String(heard.text || '').replace(/[\(\[][^\)\]]*[\)\]]/g, ' ').replace(/\s+/g, ' ').trim();
        if (long) return json({ text: text.slice(0, 4000) });
        text = text.replace(/[.。]+$/, '');
        if (text) text = text.charAt(0).toUpperCase() + text.slice(1);
        return json({ text: text.slice(0, 60) });
      }
      case 'press': {
        const { data, error } = await supa.from('porch_press')
          .select('id,edition_date,headline,body,source_name,source_url,briefs,short_text,audio_path,audio_full_path')
          .eq('household_id', hh).eq('status', 'published').order('edition_date', { ascending: false }).limit(8);
        if (error) throw error;
        return json({ rows: data || [] });
      }
      case 'calendar': {
        const from = /^\d{4}-\d{2}-\d{2}$/.test(body.from) ? body.from : '1900-01-01';
        const { data, error } = await supa.from('porch_calendar').select('id,on_date,title,kind,yearly').eq('household_id', hh)
          .or('yearly.eq.true,on_date.gte.' + from).order('on_date', { ascending: true }).limit(500);
        if (error) throw error;
        return json({ rows: data || [] });
      }
      case 'calendarAdd': {
        const it = body.item || {};
        if (!/^\d{4}-\d{2}-\d{2}$/.test(it.date) || !String(it.title || '').trim()) return json({ error: 'a day and a title are needed' }, 400);
        const kind = ['visit', 'birthday', 'appointment', 'other'].includes(it.kind) ? it.kind : 'other';
        const { data, error } = await supa.from('porch_calendar').insert({ household_id: hh, on_date: it.date,
          title: String(it.title).trim().slice(0, 80), kind, yearly: !!it.yearly, created_by: null })
          .select('id,on_date,title,kind,yearly').single();
        if (error) throw error;
        return json({ row: data });
      }
      case 'calendarRemove': {
        if (!isId(body.id)) return json({ error: 'which day?' }, 400);
        const { error } = await supa.from('porch_calendar').delete().eq('household_id', hh).eq('id', body.id);
        if (error) throw error;
        return json({ ok: true });
      }
      // ---- looking after the frame from afar ----
      // The frame says how it is; that is kept in the family's own storage as
      // {household}/frame/status.json (the newest report only). It is told two things
      // back, both read from {household}/frame/current.json, which the family puts there:
      //   the porch page it should be showing (a version name and the sha-256 of
      //   {household}/frame/page-<version>.zip), and at most one errand from a short
      //   fixed list: reload the page, restart the app, or go back a version.
      // Nothing else can be asked of the frame from here.
      case 'checkin': {
        const report = body.report && typeof body.report === 'object' ? body.report : {};
        const status = JSON.stringify({ at: new Date().toISOString(), frame: frame.id, report }).slice(0, 20000);
        await supa.storage.from(BUCKET).upload(`${hh}/frame/status.json`, new Blob([status], { type: 'application/json' }),
          { upsert: true, contentType: 'application/json', cacheControl: '0' });
        let page = null, command = null;
        const { data: file } = await supa.storage.from(BUCKET).download(`${hh}/frame/current.json?t=${Date.now()}`);
        if (file) {
          try {
            const m = JSON.parse(await file.text());
            if (typeof m.version === 'string' && VERSION.test(m.version) && /^[0-9a-f]{64}$/.test(m.sha256 || '')) {
              const { data: s } = await supa.storage.from(BUCKET).createSignedUrl(`${hh}/frame/page-${m.version}.zip`, 900);
              if (s?.signedUrl) page = { version: m.version, sha256: m.sha256, url: s.signedUrl };
            }
            if (m.command && typeof m.command.id === 'string' && ['reload', 'restart', 'back'].includes(m.command.do)) {
              command = { id: m.command.id.slice(0, 40), do: m.command.do };
            }
          } catch (_) { /* a broken note: tell the frame nothing */ }
        }
        return json({ page, command });
      }
      default:
        return json({ error: 'not something the frame can ask' }, 400);
    }
  } catch (e) {
    console.error('porch-frame', e);
    return json({ error: (e as Error)?.message || 'something went wrong' }, 500);
  }
});
