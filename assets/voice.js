// A grown-up's own voice for the kids' games.
//
// Recordings live in the private Supabase Storage bucket "voice" under
// {household_id}/{game}/{name}.wav, so every device in the family plays the
// same ones. A game can also ship a few recordings of its own in ./audio/
// ("bundled"); a recording made in the app wins over a bundled one.
//
//   <script src="../../assets/auth.js"></script>
//   <script src="../../assets/voice.js"></script>
//   Voice.start('sightwords', ['it', 'in']);   // bundled: ./audio/it.mp3 ...
//   if (!Voice.play('it')) fallBackToBuiltInVoice();
//
// Recording (for the grown-up screen):
//   var take = await Voice.record();   // asks for the microphone
//   var wav  = await take.stop();      // trimmed, evened-out WAV blob
//   await Voice.save('it', wav);
//
// Everything is stored as plain WAV: every phone and tablet can play it,
// whatever format its own recorder produces.

(function (global) {
  var BUCKET = 'voice', RATE = 22050;
  var game = '', folder = null, bundled = {}, mine = {}, urls = {}, loading = {};
  var player = null, micStream = null, ready = null;

  function client() { return global.Auth.client; }
  function path(name) { return folder + '/' + name + '.wav'; }

  // ---- finding what has been recorded ----
  function start(gameName, bundledNames) {
    game = gameName;
    (bundledNames || []).forEach(function (n) { bundled[n] = true; });
    ready = (async function () {
      try {
        await global.Auth.ready;
        var r = await client().rpc('my_household_ids');
        var hh = r.data && r.data[0];
        if (!hh) return;
        folder = hh + '/' + game;
        var l = await client().storage.from(BUCKET).list(folder, { limit: 1000 });
        (l.data || []).forEach(function (f) {
          var m = /^(.+)\.wav$/.exec(f.name);
          if (m) mine[m[1]] = f.updated_at || f.created_at || '1';
        });
        // fetch them quietly, one at a time, so the first play is instant
        var names = Object.keys(mine);
        for (var i = 0; i < names.length; i++) { try { await load(names[i]); } catch (e) {} }
      } catch (e) { /* offline or not set up yet: bundled + built-in voice still work */ }
    })();
    return ready;
  }

  function has(name) { return !!(mine[name] || bundled[name]); }
  function recorded(name) { return !!mine[name]; }

  // ---- playing ----
  async function load(name) {
    if (urls[name]) return urls[name];
    if (loading[name]) return loading[name];
    loading[name] = (async function () {
      var key = '/__voice/' + path(name) + '?v=' + encodeURIComponent(mine[name]);
      var cache = null, blob = null;
      try { cache = await caches.open('voice-v1'); var hit = await cache.match(key); if (hit) blob = await hit.blob(); } catch (e) {}
      if (!blob) {
        var d = await client().storage.from(BUCKET).download(path(name));
        if (d.error || !d.data) throw d.error || new Error('download failed');
        blob = d.data;
        try { if (cache) await cache.put(key, new Response(blob, { headers: { 'Content-Type': 'audio/wav' } })); } catch (e) {}
      }
      urls[name] = URL.createObjectURL(blob);
      return urls[name];
    })();
    try { return await loading[name]; } finally { delete loading[name]; }
  }

  // onEnd (optional) is called once, when the recording finishes or cannot play.
  function playUrl(url, onEnd) {
    if (!player) player = new Audio();
    player.onended = player.onerror = null;
    player.pause();
    var done = false, end = function () { if (!done) { done = true; if (onEnd) onEnd(); } };
    player.onended = player.onerror = end;
    player.src = url;
    var p = player.play();
    if (p && p.catch) p.catch(function (e) { if (!e || e.name !== 'AbortError') end(); });
  }

  // Returns true when a recording exists and is being played (or fetched to play).
  // onEnd lets a caller say several words in a row.
  function play(name, onFail, onEnd) {
    if (mine[name]) {
      if (urls[name]) playUrl(urls[name], onEnd);
      else load(name).then(function (u) { playUrl(u, onEnd); }).catch(function () { if (onFail) onFail(); });
      return true;
    }
    if (bundled[name]) { playUrl('audio/' + name + '.mp3', onEnd); return true; }
    return false;
  }

  function playBlob(blob) { playUrl(URL.createObjectURL(blob)); }
  function stop() { if (player) { player.onended = player.onerror = null; player.pause(); } }

  // ---- recording ----
  async function mic() {
    if (micStream && micStream.active) return micStream;
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    return micStream;
  }
  function closeMic() {
    if (micStream) micStream.getTracks().forEach(function (t) { t.stop(); });
    micStream = null;
  }

  async function record() {
    var stream = await mic();
    var chunks = [], rec = new MediaRecorder(stream);
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.start();
    return {
      stop: function () {
        return new Promise(function (resolve, reject) {
          rec.onstop = function () {
            toWav(new Blob(chunks, { type: rec.mimeType || chunks[0] && chunks[0].type || '' })).then(resolve, reject);
          };
          rec.onerror = function (e) { reject(e.error || new Error('recording failed')); };
          // a short tail so the end of the word is not clipped
          setTimeout(function () { try { rec.stop(); } catch (e) { reject(e); } }, 180);
        });
      }
    };
  }

  // Whatever the device recorded -> mono, quiet ends trimmed, evened out, WAV.
  async function toWav(blob) {
    var AC = global.AudioContext || global.webkitAudioContext;
    var ctx = new AC();
    var buf;
    try {
      var raw = await blob.arrayBuffer();
      buf = await new Promise(function (res, rej) { var p = ctx.decodeAudioData(raw, res, rej); if (p && p.then) p.then(res, rej); });
    } finally { try { ctx.close(); } catch (e) {} }

    // mix down to one channel
    var n = buf.length, mono = new Float32Array(n);
    for (var c = 0; c < buf.numberOfChannels; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < n; i++) mono[i] += d[i] / buf.numberOfChannels;
    }
    // trim the quiet before and after the word
    var peak = 0;
    for (var j = 0; j < n; j++) { var a = Math.abs(mono[j]); if (a > peak) peak = a; }
    if (peak < 0.01) throw new Error('That was silent. Check the microphone and try again.');
    var gate = Math.max(0.02, peak * 0.08), pad = Math.round(buf.sampleRate * 0.07);
    var s = 0, e = n - 1;
    while (s < n && Math.abs(mono[s]) < gate) s++;
    while (e > s && Math.abs(mono[e]) < gate) e--;
    s = Math.max(0, s - pad); e = Math.min(n - 1, e + pad * 2);
    var cut = mono.subarray(s, e + 1), gain = 0.9 / peak;

    // resample to a small, even rate
    var OAC = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    var outLen = Math.max(1, Math.round(cut.length * RATE / buf.sampleRate));
    var off = new OAC(1, outLen, RATE);
    var src = off.createBufferSource(), inBuf = off.createBuffer(1, cut.length, buf.sampleRate);
    inBuf.getChannelData(0).set(cut);
    src.buffer = inBuf; src.connect(off.destination); src.start();
    var out = (await off.startRendering()).getChannelData(0);

    // 16-bit WAV
    var bytes = new DataView(new ArrayBuffer(44 + out.length * 2));
    function str(o, t) { for (var k = 0; k < t.length; k++) bytes.setUint8(o + k, t.charCodeAt(k)); }
    str(0, 'RIFF'); bytes.setUint32(4, 36 + out.length * 2, true); str(8, 'WAVEfmt ');
    bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true);
    bytes.setUint32(24, RATE, true); bytes.setUint32(28, RATE * 2, true);
    bytes.setUint16(32, 2, true); bytes.setUint16(34, 16, true);
    str(36, 'data'); bytes.setUint32(40, out.length * 2, true);
    for (var m = 0; m < out.length; m++) {
      var v = Math.max(-1, Math.min(1, out[m] * gain));
      bytes.setInt16(44 + m * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    }
    return new Blob([bytes.buffer], { type: 'audio/wav' });
  }

  // ---- saving ----
  async function save(name, wavBlob) {
    await ready;
    if (!folder) throw new Error('Not signed in, or no connection.');
    var r = await client().storage.from(BUCKET).upload(path(name), wavBlob, { upsert: true, contentType: 'audio/wav', cacheControl: '0' });
    if (r.error) throw new Error(/bucket/i.test(r.error.message || '') ? 'The voice storage is not set up yet (run migration 030 in Supabase).' : (r.error.message || 'Could not save.'));
    mine[name] = String(Date.now());
    urls[name] = URL.createObjectURL(wavBlob);
  }

  async function remove(name) {
    await ready;
    if (!folder || !mine[name]) return;
    var r = await client().storage.from(BUCKET).remove([path(name)]);
    if (r.error) throw new Error(r.error.message || 'Could not delete.');
    delete mine[name]; delete urls[name];
  }

  global.Voice = {
    start: start, has: has, recorded: recorded, play: play, playBlob: playBlob, stop: stop,
    record: record, closeMic: closeMic, save: save, remove: remove, toWav: toWav,
    canRecord: function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && global.MediaRecorder); }
  };
})(window);
