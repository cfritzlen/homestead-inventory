// Porchlight, the porch side: everything porch.html needs from the database.
// The scene itself (sky, Yeti, the cardinal) knows nothing about Supabase; it
// asks this file what has arrived and tells it what she did.
//
//   <script src="assets/auth.js"></script>
//   <script src="assets/porch-data.js"></script>
//   await PorchData.init();
//   PorchData.watch(function (msg) { ...the cardinal flies in with msg... });
//
// A message handed to the scene looks like:
//   { id, from, body, photos: [objectURL...], voice: objectURL|null, seconds,
//     video: objectURL|null, videoSeconds, loadVideo, sentAt, openedAt }
// Photos, the voice note and the video are downloaded BEFORE the scene hears
// about a new message, so they show and play the moment she taps the cardinal.
//
// Today the porch page is opened by a signed-in family member (to try it out).
// When the real frame gets its own narrow key, only this file changes.

(function (global) {
  var BUCKET = 'porch', POLL_MS = 15000, HER_NAME = 'Mama K';
  var KEEP = 64;   // photos and voice notes held ready at once (the newest letters); older ones are let go
  var KEEP_VIDEOS = 2;   // videos held ready at once (see fetchVideo)
  var hh = null, told = {}, media = {}, order = [], timer = null;
  var videos = {}, videoOrder = [];

  function db() { return global.Auth.client.from('porch_messages'); }
  function store() { return global.Auth.client.storage.from(BUCKET); }
  function uuid() {
    if (global.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  }

  async function init() {
    await global.Auth.ready;
    var r = await global.Auth.client.rpc('my_household_ids');
    hh = r.data && r.data[0];
    if (!hh) throw new Error('no family');
    return hh;
  }

  // Downloaded photos and voice notes, most recently used last. This page stays
  // open for weeks, so only the newest KEEP are held; the rest are released.
  async function fetchUrl(path) {
    var at = order.indexOf(path);
    if (at >= 0) order.splice(at, 1);
    if (!media[path]) {
      var d = await store().download(path);
      if (d.error || !d.data) throw d.error || new Error('download failed');
      media[path] = URL.createObjectURL(d.data);
    }
    order.push(path);
    while (order.length > KEEP) { var old = order.shift(); URL.revokeObjectURL(media[old]); delete media[old]; }
    return media[path];
  }

  // A video is downloaded whole, like the photos, and not played straight off the
  // internet through a link. Three reasons: it starts the instant she taps and never
  // stops to wait on the porch's wifi; a link to this private bucket runs out after
  // a while, and this page stays open for weeks; and the frame's old browser is
  // happiest with a file it already has. The price is memory: a clip can be 8 MB,
  // against a few hundred KB for a photo. So videos get their own short shelf: only
  // the newest KEEP_VIDEOS are held, and an earlier letter's video is not fetched
  // until she opens that letter again (loadVideo, below). If a clip she is about to
  // watch was let go in the meantime, the scene asks for it again.
  async function fetchVideo(path) {
    var at = videoOrder.indexOf(path);
    if (at >= 0) videoOrder.splice(at, 1);
    if (!videos[path]) {
      var d = await store().download(path);
      if (d.error || !d.data) throw d.error || new Error('download failed');
      videos[path] = URL.createObjectURL(d.data);
    }
    videoOrder.push(path);
    while (videoOrder.length > KEEP_VIDEOS) { var old = videoOrder.shift(); URL.revokeObjectURL(videos[old]); delete videos[old]; }
    return videos[path];
  }

  // Database row -> what the scene uses, with its photos and voice ready to show.
  // strict: fail if anything is missing (a new arrival waits for the next look
  // instead of landing without its picture or its voice). Otherwise a missing
  // piece is skipped, which is right for an old letter whose file is gone.
  async function ready(row, strict) {
    var photos = [];
    for (var i = 0; i < (row.photos || []).length; i++) {
      try { photos.push(await fetchUrl(row.photos[i])); } catch (e) { if (strict) throw e; }
    }
    var voice = null;
    if (row.voice_path) { try { voice = await fetchUrl(row.voice_path); } catch (e) { if (strict) throw e; } }
    // A new arrival's video is fetched now (strict); an earlier letter's only when she opens it.
    var video = null, loadVideo = null;
    if (row.video_path) {
      loadVideo = function () { return fetchVideo(row.video_path); };
      if (strict) video = await fetchVideo(row.video_path);
    }
    return { id: row.id, from: row.from_name, body: row.body || '', photos: photos, voice: voice,
             seconds: Number(row.voice_seconds) || 0, video: video, videoSeconds: Number(row.video_seconds) || 0, loadVideo: loadVideo, sentAt: row.created_at, openedAt: row.opened_at,
             fromPorch: row.direction === 'from_porch' };
  }

  // Messages that are due and that she has not opened yet, oldest first.
  async function waiting() {
    var r = await db().select('*').eq('household_id', hh).eq('direction', 'to_porch').is('opened_at', null)
      .lte('deliver_at', new Date().toISOString()).order('created_at', { ascending: true }).limit(10);
    if (r.error) throw r.error;
    return r.data || [];
  }

  // Calls onArrive(message) once for each new message, after its media is on the device.
  function watch(onArrive, onError) {
    async function look() {
      if (document.hidden) return;
      try {
        var rows = await waiting();
        for (var i = 0; i < rows.length; i++) {
          var id = rows[i].id;
          if (told[id]) continue;
          told[id] = true;                       // set first, so two looks cannot both deliver it
          var msg;
          try { msg = await ready(rows[i], true); }
          catch (e) { delete told[id]; continue; }   // a download failed: try again at the next look
          onArrive(msg);
        }
      } catch (e) { if (onError) onError(e); }
    }
    look();
    clearInterval(timer);
    timer = setInterval(look, POLL_MS);
    document.addEventListener('visibilitychange', look);   // catch up at once when the screen wakes
  }

  function stamp(id, column) {
    var patch = {}; patch[column] = new Date().toISOString();
    return db().update(patch).eq('id', id).is(column, null).then(function () {}, function () {});
  }
  function landed(id) { return stamp(id, 'landed_at'); }   // the cardinal is on the railing
  function opened(id) { return stamp(id, 'opened_at'); }   // she opened it

  // She sends the cardinal back with a plain hello.
  async function hello(replyTo) {
    var r = await db().insert({ household_id: hh, direction: 'from_porch', from_name: HER_NAME, reply_to: replyTo || null });
    if (r.error) throw r.error;
  }

  // She sends the cardinal back with a voice note (a WAV blob from assets/voice.js).
  async function voiceReply(replyTo, wavBlob, seconds) {
    var id = uuid(), path = hh + '/' + id + '/voice.wav';
    var up = await store().upload(path, wavBlob, { contentType: 'audio/wav', cacheControl: '31536000' });
    if (up.error) throw up.error;
    var r = await db().insert({ id: id, household_id: hh, direction: 'from_porch', from_name: HER_NAME,
                                reply_to: replyTo || null, voice_path: path, voice_seconds: seconds || null });
    if (r.error) { try { await store().remove([path]); } catch (e) {} throw r.error; }
  }

  // Earlier letters: everything she has opened, newest first. PorchData.open(row)
  // turns one into a message with its photos and voice ready.
  async function letters() {
    var r = await db().select('*').eq('household_id', hh).eq('direction', 'to_porch').not('opened_at', 'is', null)
      .order('created_at', { ascending: false }).limit(50);
    if (r.error) throw r.error;
    return r.data || [];
  }

  // The Pollyanna Press: the newest editions, today's (or the last one written) first.
  function pressDate(d) {
    var p = String(d).split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2]);
    var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return DAYS[dt.getDay()] + ', ' + MONTHS[dt.getMonth()] + ' ' + dt.getDate();
  }
  async function press() {
    var later = function (p) { return p ? function () { return fetchUrl(p); } : null; };   // a recording, fetched when asked for
    var r = await global.Auth.client.from('porch_press').select('id,edition_date,headline,body,source_name,source_url,briefs,short_text,audio_path,audio_full_path')
      .eq('household_id', hh).eq('status', 'published').order('edition_date', { ascending: false }).limit(8);
    if (r.error) throw r.error;
    return (r.data || []).map(function (e) {
      return { id: e.id, day: e.edition_date, date: pressDate(e.edition_date), edition: 'Millerton edition', headline: e.headline,
               body: e.body || [], source: e.source_name || '', url: e.source_url || '',
               short: e.short_text || '', loadAudio: later(e.audio_path), loadAudioFull: later(e.audio_full_path),
               briefs: (e.briefs || []).map(function (b) { return { headline: b.headline, text: b.text, source: b.source_name || '', url: b.source_url || '' }; }) };
    });
  }
  // Asks for today's paper to be written now (it takes a minute or two).
  function pressNow(force) {
    return global.Auth.client.functions.invoke('pollyanna-press', { body: { force: !!force } });
  }
  // Asks for today's paper to be recorded, the short version and the whole story (the paper is already out).
  function pressVoice() {
    return global.Auth.client.functions.invoke('pollyanna-press', { body: { voice: true } });
  }

  // The calendar: her own days (visits, birthdays, appointments). Holidays are
  // worked out on the porch and are not kept here. A yearly day is kept from any
  // year; the rest from the start of last month on.
  function cal() { return global.Auth.client.from('porch_calendar'); }
  function calItem(r) { return { id: r.id, date: r.on_date, title: r.title, kind: r.kind, yearly: !!r.yearly }; }
  async function calendar() {
    var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1);
    var from = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-01';
    var r = await cal().select('id,on_date,title,kind,yearly').eq('household_id', hh)
      .or('yearly.eq.true,on_date.gte.' + from).order('on_date', { ascending: true }).limit(500);
    if (r.error) throw r.error;
    return (r.data || []).map(calItem);
  }
  async function calendarAdd(item) {
    var r = await cal().insert({ household_id: hh, on_date: item.date, title: String(item.title).slice(0, 80),
                                 kind: item.kind || 'other', yearly: !!item.yearly }).select('id,on_date,title,kind,yearly').single();
    if (r.error) throw r.error;
    return calItem(r.data);
  }
  async function calendarRemove(id) {
    var r = await cal().delete().eq('household_id', hh).eq('id', id);
    if (r.error) throw r.error;
  }

  global.PorchData = { calendar: calendar, calendarAdd: calendarAdd, calendarRemove: calendarRemove, init: init, watch: watch, landed: landed, opened: opened, hello: hello,
                       voiceReply: voiceReply, letters: letters, open: ready, press: press, pressNow: pressNow, pressVoice: pressVoice };
})(window);
