/*
  frame-data.js — FRAME ONLY. Stands in for assets/porch-data.js on the picture frame.

  The family's porch page signs in and talks to the database directly. The frame does
  neither. Everything it needs goes through one server function ("porch-frame"), which
  answers a short fixed list of questions for one household. The frame proves itself with
  a key that was made on the frame and never leaves the app: this page cannot even read
  it. The page hands a question to the app (PorchShell.frameCall), the app adds the key
  and sends it, and the answer comes back here.

  Photos, voice notes and recordings arrive as links that work for five minutes; each is
  downloaded at once and kept on the frame, exactly as porch-data.js does.

  Same shape as PorchData in assets/porch-data.js, so porch.html does not change. Left
  out on purpose: asking for a paper to be written or recorded (that costs money, and
  stays with signed-in family members).
*/
(function (global) {
  'use strict';
  var shell = global.PorchShell;
  if (!shell || !shell.frameCall) return;          // not in the frame app: shell-stub.js supplies a pretend one

  var POLL_MS = 15000, KEEP = 64, KEEP_VIDEOS = 2;
  var told = {}, media = {}, order = [], videos = {}, videoOrder = [], timer = null;
  var calls = {}, nextCall = 1;

  // ---- asking the server, by way of the app ----
  function ask(action, more) {
    return new Promise(function (resolve, reject) {
      var id = nextCall++, body = { action: action };
      for (var k in (more || {})) body[k] = more[k];
      calls[id] = { resolve: resolve, reject: reject };
      shell.frameCall(id, JSON.stringify(body));
    });
  }
  // the app calls this with the answer (status 0: it could not reach the server)
  function done(id, status, text) {
    var c = calls[id];
    if (!c) return;
    delete calls[id];
    var data = null;
    try { data = JSON.parse(text); } catch (e) { /* not JSON */ }
    if (status === 200 && data) c.resolve(data);
    else c.reject(new Error(status === 0 ? 'no connection' : status === 401 ? 'this frame is not known yet' : (data && data.error) || ('server said ' + status)));
  }

  // ---- photos and recordings, downloaded and kept (most recently used last) ----
  async function downloadOnce(path) {
    var r = await ask('media', { paths: [path] }), url = r.urls && r.urls[path];
    if (!url) throw new Error('no link');
    var res = await fetch(url);
    if (!res.ok) throw new Error('download failed (' + res.status + ')');
    var blob = await res.blob();
    if (!blob.size) throw new Error('it came back empty');
    return URL.createObjectURL(blob);
  }
  // Three tries, a few seconds apart: a voice note that failed to download once used to
  // arrive with no sound at all, and its Play button then only pretended to play.
  async function download(path) {
    for (var n = 1; ; n++) {
      try { return await downloadOnce(path); }
      catch (e) {
        console.log('PORCHDATA could not fetch ' + path.split('/').pop() + ' (try ' + n + '): ' + e.message);
        if (n >= 3) throw e;
        await new Promise(function (ok) { setTimeout(ok, 2500 * n); });
      }
    }
  }
  async function shelf(path, held, list, keep) {
    var at = list.indexOf(path);
    if (at >= 0) list.splice(at, 1);
    if (!held[path]) held[path] = await download(path);
    list.push(path);
    while (list.length > keep) { var old = list.shift(); URL.revokeObjectURL(held[old]); delete held[old]; }
    return held[path];
  }
  function fetchUrl(path) { return shelf(path, media, order, KEEP); }
  function fetchVideo(path) { return shelf(path, videos, videoOrder, KEEP_VIDEOS); }

  // Database row -> what the scene uses (see assets/porch-data.js for strict)
  async function ready(row, strict) {
    var photos = [];
    for (var i = 0; i < (row.photos || []).length; i++) {
      try { photos.push(await fetchUrl(row.photos[i])); } catch (e) { if (strict) throw e; }
    }
    var voice = null;
    if (row.voice_path) { try { voice = await fetchUrl(row.voice_path); } catch (e) { if (strict) throw e; } }
    var video = null, loadVideo = null;
    if (row.video_path) {
      loadVideo = function () { return fetchVideo(row.video_path); };
      if (strict) video = await fetchVideo(row.video_path);
    }
    return { id: row.id, from: row.from_name, body: row.body || '', photos: photos, voice: voice,
             seconds: Number(row.voice_seconds) || 0, video: video, videoSeconds: Number(row.video_seconds) || 0, loadVideo: loadVideo,
             sentAt: row.created_at, openedAt: row.opened_at, fromPorch: row.direction === 'from_porch' };
  }

  // Never fails: a frame that starts before its Wi-Fi is up, or before the family has let
  // it in, still shows the porch and keeps asking (watch, below).
  function init() {
    return ask('waiting').then(function () { console.log('PORCHDATA the server knows this frame'); return true; },
                               function (e) { console.log('PORCHDATA ' + e.message); return true; });
  }

  function watch(onArrive, onError) {
    async function look() {
      if (document.hidden) return;
      try {
        var answer = await ask('waiting'), rows = answer.rows || [];
        // things the family pressed on their phone for her porch to do (see PorchPlay in porch.html)
        (answer.play || []).forEach(function (c) {
          var ok = false;
          try { ok = !!(global.PorchPlay && global.PorchPlay(c)); } catch (e) { /* ignore */ }
          console.log('PORCHPLAY ' + c.do + ' ' + c.what + (ok ? '' : ' (not possible just now)'));
        });
        for (var i = 0; i < rows.length; i++) {
          var id = rows[i].id;
          if (told[id]) continue;
          told[id] = true;
          var msg;
          try { msg = await ready(rows[i], true); }
          catch (e) { delete told[id]; continue; }
          onArrive(msg);
        }
      } catch (e) { if (onError) onError(e); }
    }
    look();
    clearInterval(timer);
    timer = setInterval(look, POLL_MS);
    document.addEventListener('visibilitychange', look);
  }

  function quiet(p) { return p.then(function () {}, function () {}); }
  function landed(id) { return quiet(ask('landed', { id: id })); }
  function opened(id) { return quiet(ask('opened', { id: id })); }
  function hello(replyTo) { return ask('hello', { replyTo: replyTo || null }); }

  async function voiceReply(replyTo, wavBlob, seconds) {
    var s = await ask('voiceStart');
    var up = await fetch(s.url, { method: 'PUT', headers: { 'content-type': 'audio/wav' }, body: wavBlob });
    if (!up.ok) throw new Error('the recording could not be sent');
    await ask('voiceDone', { id: s.id, replyTo: replyTo || null, seconds: seconds || null });
  }

  async function letters() { return (await ask('letters')).rows || []; }

  function pressDate(d) {
    var p = String(d).split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2]);
    var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return DAYS[dt.getDay()] + ', ' + MONTHS[dt.getMonth()] + ' ' + dt.getDate();
  }
  async function press() {
    var later = function (p) { return p ? function () { return fetchUrl(p); } : null; };
    return ((await ask('press')).rows || []).map(function (e) {
      return { id: e.id, day: e.edition_date, date: pressDate(e.edition_date), edition: 'Millerton edition', headline: e.headline,
               body: e.body || [], source: e.source_name || '', url: e.source_url || '',
               short: e.short_text || '', loadAudio: later(e.audio_path), loadAudioFull: later(e.audio_full_path),
               briefs: (e.briefs || []).map(function (b) { return { headline: b.headline, text: b.text, source: b.source_name || '', url: b.source_url || '' }; }) };
    });
  }
  function notHere() { return Promise.resolve({ error: { message: 'The frame cannot ask for a paper.' } }); }

  function calItem(r) { return { id: r.id, date: r.on_date, title: r.title, kind: r.kind, yearly: !!r.yearly }; }
  async function calendar() {
    var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1);
    var from = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-01';
    return ((await ask('calendar', { from: from })).rows || []).map(calItem);
  }
  async function calendarAdd(item) { return calItem((await ask('calendarAdd', { item: item })).row); }
  function calendarRemove(id) { return ask('calendarRemove', { id: id }).then(function () {}); }
  // what she said, written down (for the calendar): the recording goes up, the words come back
  // long: a page for her notebook (whole sentences, up to two minutes) rather than a calendar line
  async function say(wavBlob, long) {
    var s = await ask('sayStart');
    var up = await fetch(s.url, { method: 'PUT', headers: { 'content-type': 'audio/wav' }, body: wavBlob });
    if (!up.ok) throw new Error('the recording could not be sent');
    return (await ask('sayDone', { id: s.id, long: !!long })).text || '';
  }

  // "I am up": fifteen seconds after the page has loaded with the porch built, tell the
  // app. A newly fetched page is only kept once it has said this (see Pages.java).
  global.addEventListener('load', function () {
    setTimeout(function () {
      if (global.Porch && global.MP && MP.scene && document.getElementById('art') && shell.pageOk) shell.pageOk();
    }, 15000);
  });

  global.FrameData = { _done: done, ask: ask };
  global.PorchData = { calendar: calendar, calendarAdd: calendarAdd, calendarRemove: calendarRemove, say: say, init: init, watch: watch, landed: landed, opened: opened,
                       hello: hello, voiceReply: voiceReply, letters: letters, open: ready, press: press, pressNow: notHere, pressVoice: notHere };
})(window);
