// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: pollyanna-press
//
// Writes the day's Pollyanna Press: a small paper of good news for the porch
// (porch.html). Three steps, each one a call to Claude:
//   1. a reporter searches the news for kind, hopeful, true stories;
//   2. an editor picks one lead story and up to three short ones and writes
//      them fresh, in plain words, naming the source of each;
//   3. a second reader checks the finished paper and can strike anything that
//      is sad, frightening, disputed or not clearly from the named source.
// If any step fails, nothing is saved: yesterday's paper stays on the porch and
// the timer knocks again an hour later.
//
// Trigger: cron, hourly from 08:00 to 12:00 UTC (033_pollyanna_press.sql). The
// function does nothing before 4 AM in Millerton, or for a family that already
// has today's edition. A signed-in family member can also ask for today's
// paper ({ force: true } writes it again).
//
// Env / secrets:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY  — auto-provided
//   ANTHROPIC_API_KEY                        — already set for ai-extract
//   ELEVENLABS_API_KEY                       — optional: with it, the short version and
//                                              the whole lead story are also recorded
//                                              in a natural voice
//   PRESS_VOICE_ID                           — optional: which ElevenLabs voice reads it
//   PRESS_MODEL                              — optional, default claude-opus-5-5

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const MODEL = Deno.env.get('PRESS_MODEL') || 'claude-opus-5-5';
const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY') || '';
const VOICE_KEY = Deno.env.get('ELEVENLABS_API_KEY') || '';
const VOICE_ID = Deno.env.get('PRESS_VOICE_ID') || 'JBFqnCBsd6RMkjVDRZzb';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const TZ = 'America/New_York';
const FIRST_HOUR = 4;        // not before 4 AM in Millerton
const MAX_SEARCHES = 6;
const MAX_BRIEFS = 3;

const supa = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

// The date and hour in Millerton right now.
function millertonNow() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  const date = `${get('year')}-${get('month')}-${get('day')}`;
  const long = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date());
  return { date, hour: Number(get('hour')), long };
}

// ---------- Claude ----------
async function claude(body: Record<string, unknown>, timeoutMs: number): Promise<any> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODEL, max_tokens: 16000, ...body }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Claude ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return await res.json();
}
function textOf(msg: any): string {
  return (msg.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
}
function finished(msg: any, step: string) {
  if (msg.stop_reason !== 'end_turn') throw new Error(`${step} stopped early (${msg.stop_reason})`);
}
// Every page the search actually returned, however deep it sits in the reply.
function collectUrls(node: any, into: Set<string>) {
  if (Array.isArray(node)) { for (const n of node) collectUrls(n, into); return; }
  if (!node || typeof node !== 'object') return;
  if (node.type === 'web_search_result' && typeof node.url === 'string') into.add(node.url);
  for (const k of Object.keys(node)) if (typeof node[k] === 'object') collectUrls(node[k], into);
}
function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch (_) { return ''; }
}

const HOUSE_RULES = `The Pollyanna Press is a small daily paper of good news for one reader: a retired schoolteacher in her later years who lives in Millerton, New York, in the Hudson Valley. Her family gives it to her so that each morning starts with something true and kind.

What belongs in it: people helping people; animals and the natural world; wins in science and medicine; teachers, pupils, schools and libraries; small-town kindness; craft, music, gardens, books. A story from Millerton, Dutchess County or the Hudson Valley is especially welcome when a good one exists, but never force one.

Any happy story belongs, not only animal stories. Keep the paper varied from day to day: no more than one item in an edition is about animals, and an animal story does not lead when a recent lead was about animals.

What never belongs: politics, elections and government fights; crime, courts and violence; war; disasters, accidents and deaths (even with a brave rescue attached); illness stories that dwell on suffering; celebrity gossip; money markets; anything disputed, alarming or sad; fundraising appeals; advertising dressed as news.`;

// Step 1: the reporter.
async function research(today: string, recent: string[]) {
  const urls = new Set<string>();
  const messages: any[] = [{
    role: 'user',
    content: `${HOUSE_RULES}

Today is ${today}. Search the news for stories for tomorrow morning's edition. Look for things reported in the last few days by established news outlets, public broadcasters, universities, museums, parks and wildlife bodies or good local papers. Skip anything you can only see behind a paywall, and anything you cannot find reported by a source you would trust.

${recent.length ? `These headlines ran recently, so find different stories:\n- ${recent.join('\n- ')}\n\n` : ''}Come back with six to eight candidate stories of at least four different kinds (see what belongs in the paper), no more than two of them about animals, so search for people, science, schools, towns, arts and gardens as well as wildlife. For each one give: what happened, with the names, places, numbers and dates a writer would need; when it was reported; the name of the outlet; and the exact address of the page you found it on, copied from the search results. Report only what the sources say. Plain notes are fine, I will do the writing.`,
  }];
  const tools = [{
    type: 'web_search_20260318', name: 'web_search', max_uses: MAX_SEARCHES, allowed_callers: ['direct'],
    blocked_domains: ['nytimes.com', 'wsj.com', 'washingtonpost.com', 'ft.com'],
    user_location: { type: 'approximate', city: 'Millerton', region: 'New York', country: 'US', timezone: TZ },
  }];
  let notes = '';
  for (let turn = 0; turn < 5; turn++) {
    const msg = await claude({ messages, tools, output_config: { effort: 'medium' } }, 120_000);
    collectUrls(msg.content, urls);
    notes += textOf(msg);
    if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); continue; }
    finished(msg, 'The search');
    return { notes, urls };
  }
  throw new Error('The search did not finish');
}

// Step 2: the editor.
const STORY = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    source_name: { type: 'string' },
    source_url: { type: 'string' },
  },
  required: ['headline', 'source_name', 'source_url'],
  additionalProperties: false,
};
const EDITION_SCHEMA = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    lead: { ...STORY, properties: { ...STORY.properties, paragraphs: { type: 'array', items: { type: 'string' } } }, required: [...STORY.required, 'paragraphs'] },
    briefs: { type: 'array', items: { ...STORY, properties: { ...STORY.properties, text: { type: 'string' } }, required: [...STORY.required, 'text'] } },
    short: { type: 'string' },
  },
  required: ['ok', 'lead', 'briefs', 'short'],
  additionalProperties: false,
};
async function write(today: string, notes: string, recent: string[]) {
  const msg = await claude({
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: EDITION_SCHEMA } },
    messages: [{
      role: 'user',
      content: `${HOUSE_RULES}

You are the editor. Today is ${today}. Below are a reporter's notes. Choose the one story that would most gladden this reader for the lead, and up to ${MAX_BRIEFS} others as short items, of different kinds from one another: at most one about animals, and not an animal story for the lead if the recently run headlines below already lean that way. Leave out anything that breaks the rules above or that you are not sure is true; two good stories are better than four doubtful ones. If no story is fit to lead, set ok to false.${recent.length ? `\n\nRecently run, so do not repeat: ${recent.join('; ')}.` : ''}

How to write it:
- Write every story fresh in your own words. Do not copy sentences from the source and do not quote anyone at length.
- Use only facts that are in the notes. Add nothing, guess nothing, and do not address the reader or mention her.
- Warm, plain newspaper prose, read aloud easily. Short sentences. No exclamation marks, no puns in the headlines, no moral at the end.
- Lead: a headline of at most nine words, then four paragraphs, 190 to 230 words in all.
- Short items: a headline of at most seven words and one or two sentences, 40 words at most.
- short: the lead story told again to be listened to, by her or by young children, in 70 to 100 words. Simple words a six-year-old knows, short sentences, the same facts and no new ones, nothing frightening. Explain any hard word in passing. Write numbers the way they are said aloud. No headline, no greeting, no question to the listener.
- source_name is the outlet as readers know it (for example "Associated Press"). source_url is the page address exactly as it appears in the notes.

<notes>
${notes}
</notes>`,
    }],
  }, 90_000);
  finished(msg, 'The writing');
  return JSON.parse(textOf(msg));
}

// Step 3: the second reader.
async function review(edition: any) {
  const msg = await claude({
    output_config: {
      effort: 'low',
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: { lead_ok: { type: 'boolean' }, briefs_ok: { type: 'array', items: { type: 'boolean' } }, reason: { type: 'string' } },
          required: ['lead_ok', 'briefs_ok', 'reason'],
          additionalProperties: false,
        },
      },
    },
    messages: [{
      role: 'user',
      content: `${HOUSE_RULES}

You are the last reader before the paper goes to her porch. Read the edition below and decide, story by story, whether it may run. Strike a story if it touches anything on the "never belongs" list, if it could worry, sadden or frighten her, if it reads as advertising, or if a claim in it sounds exaggerated or unlikely to be true. When in doubt, strike it. Give one answer for the lead and one for each short item, in order, and say briefly why you struck anything.

<edition>
${JSON.stringify(edition, null, 2)}
</edition>`,
    }],
  }, 60_000);
  finished(msg, 'The check');
  return JSON.parse(textOf(msg));
}

function clean(s: unknown, max: number): string {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

async function makeEdition(today: string, recent: string[], step: (s: string) => Promise<void>) {
  await step('searching for stories');
  const { notes, urls } = await research(today, recent);
  if (!notes.trim() || !urls.size) throw new Error('The search found nothing');
  await step('writing the paper');
  const draft = await write(today, notes, recent);
  if (!draft.ok) throw new Error('No story fit to lead today');

  // A story may only name a source the search really returned.
  const hosts = new Set([...urls].map(hostOf));
  const known = (s: any) => !!hostOf(s.source_url) && hosts.has(hostOf(s.source_url));
  if (!known(draft.lead)) throw new Error('The lead story named a source the search did not return');
  draft.briefs = (draft.briefs || []).filter(known).slice(0, MAX_BRIEFS);

  await step('checking the paper');
  const verdict = await review(draft);
  if (!verdict.lead_ok) throw new Error(`The check struck the lead story: ${clean(verdict.reason, 200)}`);
  const briefs = draft.briefs.filter((_: any, i: number) => verdict.briefs_ok?.[i] === true);

  const body = (draft.lead.paragraphs || []).map((p: string) => clean(p, 900)).filter(Boolean).slice(0, 6);
  const headline = clean(draft.lead.headline, 120);
  if (!headline || body.length < 2) throw new Error('The lead story came back too short');
  return {
    headline, body,
    source_name: clean(draft.lead.source_name, 80),
    source_url: clean(draft.lead.source_url, 500),
    briefs: briefs.map((b: any) => ({
      headline: clean(b.headline, 100), text: clean(b.text, 400),
      source_name: clean(b.source_name, 80), source_url: clean(b.source_url, 500),
    })).filter((b: any) => b.headline && b.text),
    short_text: clean(draft.short, 900) || null,
    model: MODEL,
  };
}

// Writes today's paper for the given families (one search serves them all).
// A piece of the paper, read by a natural voice (ElevenLabs), as an MP3.
async function speak(text: string, patience = 60_000): Promise<Uint8Array> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), patience);
  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': VOICE_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.55, similarity_boost: 0.75, speed: 0.92 } }),
      signal: ctl.signal,
    });
    if (!res.ok) throw new Error(`The voice service said ${res.status}: ${clean(await res.text(), 200)}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length < 2000) throw new Error('The voice service sent back an empty recording');
    return bytes;
  } finally { clearTimeout(t); }
}

// Records one telling and files it for each family. Returns the paths, or throws.
// The short version is <date>.mp3; the whole story is <date>-full.mp3.
async function record(ids: string[], date: string, text: string, full: boolean): Promise<Record<string, string>> {
  const mp3 = await speak(text, full ? 150_000 : 60_000);
  const paths: Record<string, string> = {};
  for (const id of ids) {
    const path = `${id}/press/${date}${full ? '-full' : ''}.mp3`;
    const { error } = await supa.storage.from('porch').upload(path, mp3, { contentType: 'audio/mpeg', upsert: true });
    if (error) throw new Error(`Saving the recording failed: ${error.message}`);
    paths[id] = path;
  }
  return paths;
}

// Records both tellings at once, the short version and the whole story, and notes
// each on the paper as soon as it is ready. One failing does not stop the other.
// Returns what went wrong, or null.
async function recordBoth(ids: string[], date: string, headline: string, short: string | null, body: string[]): Promise<string | null> {
  const file = async (column: 'audio_path' | 'audio_full_path', text: string, full: boolean) => {
    const paths = await record(ids, date, text, full);
    for (const id of ids) {
      const { error } = await supa.from('porch_press').update({ [column]: paths[id] }).eq('household_id', id).eq('edition_date', date);
      if (error) throw new Error(`Noting the recording failed: ${error.message}`);
    }
  };
  const jobs: { what: string; job: Promise<void> }[] = [];
  if (short) jobs.push({ what: 'short version', job: file('audio_path', `${headline}. ${short}`, false) });
  if (body?.length) jobs.push({ what: 'whole story', job: file('audio_full_path', `${headline}.\n\n${body.join('\n\n')}`, true) });
  const done = await Promise.allSettled(jobs.map((j) => j.job));
  const trouble = done.map((d, i) => d.status === 'rejected' ? `the ${jobs[i].what}: ${clean((d.reason as Error)?.message || d.reason, 200)}` : '').filter(Boolean);
  return trouble.length ? trouble.join('; ') : null;
}

// A family member asked for the recordings to be made (the paper is already out).
// It records the newest edition, the one on the porch, which is yesterday's
// until today's has been written.
async function recordOnly(id: string, today: string) {
  let date = today;
  try {
    const { data: row } = await supa.from('porch_press').select('edition_date, headline, short_text, body').eq('household_id', id)
      .order('edition_date', { ascending: false }).limit(1).maybeSingle();
    if (!row) throw new Error('There is no paper yet to record');
    date = row.edition_date;
    const trouble = await recordBoth([id], date, row.headline, row.short_text, row.body || []);
    if (trouble) throw new Error(`The recording failed for ${trouble}`);
    await supa.from('porch_press_settings').update({ last_run_at: new Date().toISOString(), last_error: null }).eq('household_id', id);
  } catch (e) {
    const why = clean((e as Error)?.message || e, 500);
    console.error(`pollyanna-press: recording for ${date} failed: ${why}`);
    await supa.from('porch_press_settings').update({ last_run_at: new Date().toISOString(), last_error: why }).eq('household_id', id);
  }
}

async function run(households: { household_id: string; hold: boolean }[], date: string, long: string) {
  const ids = households.map((h) => h.household_id);
  // Each stage leaves a note, so a run that is cut short still says how far it got.
  const step = async (s: string) => {
    await supa.from('porch_press_settings')
      .update({ last_run_at: new Date().toISOString(), last_error: `Stopped while ${s}` }).in('household_id', ids);
  };
  try {
    const { data: past } = await supa.from('porch_press').select('headline, briefs')
      .lt('edition_date', date).order('edition_date', { ascending: false }).limit(14);
    const recent: string[] = [];
    for (const p of past || []) {
      recent.push(p.headline);
      for (const b of (p.briefs || [])) if (b?.headline) recent.push(b.headline);
    }
    const edition = await makeEdition(long, [...new Set(recent)].slice(0, 40), step);
    // The paper goes out first. The recordings are a nicety and take a while: if one
    // fails or the run is cut short, the paper is already out, and the reason is kept.
    const rows = households.map((h) => ({ ...edition, household_id: h.household_id, edition_date: date, status: h.hold ? 'held' : 'published', audio_path: null, audio_full_path: null }));
    const { error } = await supa.from('porch_press').upsert(rows, { onConflict: 'household_id,edition_date' });
    if (error) throw new Error(error.message);
    let voiceTrouble: string | null = null;
    if (VOICE_KEY) {
      await step('recording the paper (it is already out)');
      const trouble = await recordBoth(ids, date, edition.headline, edition.short_text, edition.body);
      if (trouble) voiceTrouble = `The paper is out, but the recording failed for ${trouble}`;
    }
    await supa.from('porch_press_settings').update({ last_run_at: new Date().toISOString(), last_error: voiceTrouble }).in('household_id', ids);
    console.log(`pollyanna-press: ${date} written for ${ids.length} famil${ids.length === 1 ? 'y' : 'ies'}: ${edition.headline}`);
  } catch (e) {
    const why = clean((e as Error)?.message || e, 500);
    console.error(`pollyanna-press: ${date} failed: ${why}`);
    await supa.from('porch_press_settings').update({ last_run_at: new Date().toISOString(), last_error: why }).in('household_id', ids);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    if (!ANTHROPIC_API_KEY) return json({ error: 'no ANTHROPIC_API_KEY' }, 500);
    let body: any = {};
    try { body = await req.json(); } catch (_) { /* empty body */ }
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { date, hour, long } = millertonNow();

    let q = supa.from('porch_press_settings').select('household_id, hold').eq('enabled', true);
    let force = false;
    // The morning timer proves itself with the key the database keeps for it
    // (migration 036); the service key still works too.
    let timer = token === SERVICE_KEY;
    const sent = req.headers.get('x-press-key') || '';
    if (!timer && sent.length >= 32) {
      const { data: k } = await supa.from('porch_press_cron').select('key').maybeSingle();
      timer = !!k?.key && k.key === sent;
    }
    if (timer) {
      if (hour < FIRST_HOUR) return json({ skipped: 'before 4 AM in Millerton' });
    } else {
      // A signed-in family member asking for their own family's paper.
      const { data: caller } = await supa.auth.getUser(token);
      if (!caller?.user) return json({ error: 'sign in first' }, 401);
      const { data: membership } = await supa.from('household_members').select('household_id')
        .eq('user_id', caller.user.id).limit(1).maybeSingle();
      if (!membership) return json({ error: 'no household' }, 403);
      if (body.voice === true) {                       // only record the newest paper
        if (!VOICE_KEY) return json({ error: 'no ELEVENLABS_API_KEY' }, 400);
        (globalThis as any).EdgeRuntime.waitUntil(recordOnly(membership.household_id, date));
        return json({ started: true, date, voice: true }, 202);
      }
      q = q.eq('household_id', membership.household_id);
      force = body.force === true;
    }
    const { data: settings, error } = await q;
    if (error) return json({ error: error.message }, 500);
    let todo = settings || [];
    if (!force && todo.length) {
      const { data: have } = await supa.from('porch_press').select('household_id').eq('edition_date', date)
        .in('household_id', todo.map((s) => s.household_id));
      const done = new Set((have || []).map((h) => h.household_id));
      todo = todo.filter((s) => !done.has(s.household_id));
    }
    if (!todo.length) return json({ skipped: 'nothing to write', date });

    // The writing takes a minute or two, so it carries on after this answer.
    (globalThis as any).EdgeRuntime.waitUntil(run(todo, date, long));
    return json({ started: true, date, households: todo.length }, 202);
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
