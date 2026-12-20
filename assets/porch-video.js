// Porchlight: making a short video that Mama K's frame can play.
//
// The frame is an older tablet. It plays MP4 (H.264 picture, AAC sound) and
// WebM (VP8 or VP9), and nothing else: not the HEVC files an iPhone records by
// itself, and not big or sharp ones. So a video never goes up as it is. This
// file records a new one, or plays one already on the phone and records it
// again, small:
//
//   at most 45 seconds, at most 960 pixels on the long side,
//   about 1.3 Mbps of picture and 96 kbps of sound (roughly 8 MB at the most),
//   MP4 with H.264 + AAC where the phone can make it (iPhone, newer Chrome),
//   otherwise WebM with VP8 + Opus (VP9 only if there is no VP8).
//
//   <script src="assets/porch-video.js"></script>
//
// Record now:
//   var cam = await PorchVideo.camera(previewVideoElement, 'user');   // 'user' = front, 'environment' = back
//   await cam.flip();                        // the other camera (before recording starts)
//   cam.start(onTick, onAutoStop);           // onTick(seconds) four times a second
//   var clip = await cam.stop();             // also lets go of the camera. If clip.tooSharp, the phone
//                                            // recorded a bigger picture than asked: give clip.blob to convert()
//   cam.close();                             // lets go of the camera without keeping anything
//
// Choose a video:
//   var job = PorchVideo.convert(fileOrBlob, { holder: element, onProgress: function (fraction) {}, onLength: function (seconds) {} });
//   var clip = await job.promise;            // job.cancel() gives up
//
// Either way a clip is { blob, seconds, type ('video/mp4' or 'video/webm'), ext ('mp4' or 'webm'),
//                        width, height, trimmed (only the first 45 seconds were kept) }.
// A failure is an Error whose message is already in plain words for the page to show.
// Two special ones: error.cancelled (they gave up) and error.needsTap (this phone
// wants a tap before it will play the video; call convert again from a button).

(function (global) {
  var MAX_SECONDS = 45, MAX_SIDE = 960, VIDEO_BPS = 1300000, AUDIO_BPS = 96000;
  var MAX_BYTES = 40 * 1024 * 1024;   // far above what the settings make; refuses a phone that ignored them
  // Tried in this order. Plain "video/mp4" is only trusted on a phone that offers no
  // WebM at all (Safari), where it means H.264 + AAC; elsewhere it could mean anything.
  var MP4 = ['video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4;codecs="avc1.4D401E,mp4a.40.2"', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1'];
  var WEBM = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9'];

  function plain(message, extra) {
    var e = new Error(message);
    for (var k in (extra || {})) e[k] = extra[k];
    return e;
  }
  function supported(mime) { try { return !!global.MediaRecorder && MediaRecorder.isTypeSupported(mime); } catch (e) { return false; } }

  // Which kind of file this phone will make: { mime, type, ext }, or null if it cannot record video.
  function pickType() {
    var only = api.only, i;   // for testing: 'mp4' or 'webm'
    if (only !== 'webm') for (i = 0; i < MP4.length; i++) if (supported(MP4[i])) return { mime: MP4[i], type: 'video/mp4', ext: 'mp4' };
    if (only !== 'mp4') for (i = 0; i < WEBM.length; i++) if (supported(WEBM[i])) return { mime: WEBM[i], type: 'video/webm', ext: 'webm' };
    var anyWebm = supported('video/webm');
    if (only !== 'webm' && !anyWebm && supported('video/mp4')) return { mime: 'video/mp4', type: 'video/mp4', ext: 'mp4' };
    return null;
  }
  // What the recorder says it really made must still be one of the kinds the frame plays.
  function framePlays(mime) {
    mime = String(mime || '').toLowerCase();
    if (/hvc1|hev1|hevc|av01|av1/.test(mime)) return false;
    if (mime.indexOf('video/mp4') === 0) return !/vp09|vp9|vp8|opus/.test(mime);
    return mime.indexOf('video/webm') === 0;
  }
  function canRecord() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && pickType()); }
  function canConvert() {
    var c = document.createElement('canvas');
    return !!(pickType() && c.captureStream && c.getContext);
  }

  function stopTracks(stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
  // Size to record at: the same shape, the long side no more than MAX_SIDE, even numbers.
  function fitSize(w, h) {
    var k = Math.min(1, MAX_SIDE / Math.max(w, h));
    return { width: Math.max(2, Math.round(w * k / 2) * 2), height: Math.max(2, Math.round(h * k / 2) * 2) };
  }

  // Copies what a <video> is showing onto a small canvas, frame after frame, and
  // offers the canvas as a moving picture that can be recorded.
  function pump(video, size) {
    var c = document.createElement('canvas'); c.width = size.width; c.height = size.height;
    var g = c.getContext('2d'), on = true, useFrames = typeof video.requestVideoFrameCallback === 'function';
    function draw() { try { g.drawImage(video, 0, 0, c.width, c.height); } catch (e) {} }
    function step() {
      if (!on) return;
      draw();
      if (useFrames) video.requestVideoFrameCallback(step); else requestAnimationFrame(step);
    }
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    step();
    return { canvas: c, stream: c.captureStream(30), draw: draw, stop: function () { on = false; } };
  }

  // How big the picture in a finished clip really is ({ width: 0, height: 0 } if it cannot be told).
  function measure(blob) {
    return new Promise(function (res) {
      var v = document.createElement('video'), url = URL.createObjectURL(blob), done = false;
      function end() {
        if (done) return; done = true;
        var size = { width: v.videoWidth || 0, height: v.videoHeight || 0 };
        v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); res(size);
      }
      v.muted = true; v.preload = 'metadata'; v.onloadedmetadata = end; v.onerror = end; setTimeout(end, 4000);
      v.src = url;
    });
  }

  // A recorder with the small settings, gathering its pieces as it goes.
  function recorder(stream, kind) {
    var rec, chunks = [];
    try { rec = new MediaRecorder(stream, { mimeType: kind.mime, videoBitsPerSecond: VIDEO_BPS, audioBitsPerSecond: AUDIO_BPS }); }
    catch (e) { rec = new MediaRecorder(stream, { mimeType: kind.mime }); }
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    return {
      start: function () { rec.start(1000); },   // a piece every second (iPhone needs the number)
      stop: function () {
        return new Promise(function (res, rej) {
          rec.onstop = function () {
            var made = rec.mimeType || kind.mime;
            if (!framePlays(made)) { rej(plain('This phone made a kind of video the porch cannot play.')); return; }
            var blob = new Blob(chunks, { type: kind.type });
            if (!blob.size) rej(plain('That did not record. Try again.'));
            else if (blob.size > MAX_BYTES) rej(plain('That video came out too big to send. Try a shorter one.'));
            else res(blob);
          };
          rec.onerror = function () { rej(plain('That did not record. Try again.')); };
          try { if (rec.state === 'inactive') rec.onstop(); else rec.stop(); } catch (e) { rej(plain('That did not record. Try again.')); }
        });
      },
      drop: function () { rec.ondataavailable = null; rec.onstop = null; try { if (rec.state !== 'inactive') rec.stop(); } catch (e) {} chunks = []; }
    };
  }

  // ---- record now: the camera and the microphone ----
  async function openStream(facing) {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: { facingMode: facing, width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 30, max: 30 } }
    });
  }
  async function camera(preview, facing) {
    if (!canRecord()) throw plain('This device cannot record a video here.');
    var stream = null, rec = null, timer = null, t0 = 0, kind = pickType();
    async function show(which) {
      var s;
      try { s = await openStream(which); }
      catch (e) {
        if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) throw plain('The camera or microphone is turned off for this page. Allow them and try again.');
        throw plain('The camera could not be opened on this device.');
      }
      if (stream) stopTracks(stream);
      stream = s; handle.facing = which;
      preview.muted = true; preview.playsInline = true; preview.setAttribute('playsinline', ''); preview.setAttribute('muted', '');
      preview.srcObject = s;
      try { await preview.play(); } catch (e) { /* it still records; the preview starts with the next tap */ }
    }
    var handle = {
      facing: facing || 'user', recording: false,
      // The other camera. If there is none, the first one comes back and this fails.
      flip: async function () {
        if (handle.recording) return;
        var was = handle.facing, next = was === 'user' ? 'environment' : 'user';
        stopTracks(stream); stream = null;   // most phones will not open one camera while the other is in use
        try { await show(next); } catch (e) { await show(was); throw plain('This device has only the one camera.'); }
      },
      start: function (onTick, onAutoStop) {
        if (handle.recording) return;
        rec = recorder(stream, kind);
        rec.start();
        handle.recording = true; t0 = Date.now();
        timer = setInterval(function () {
          var s = (Date.now() - t0) / 1000;
          if (onTick) onTick(Math.min(s, MAX_SECONDS));
          if (s >= MAX_SECONDS) { clearInterval(timer); timer = null; if (onAutoStop) onAutoStop(); }
        }, 250);
      },
      stop: async function () {
        if (!handle.recording) throw plain('That did not record. Try again.');
        clearInterval(timer); timer = null;
        var seconds = Math.min(MAX_SECONDS, (Date.now() - t0) / 1000), r = rec; rec = null; handle.recording = false;
        try {
          var blob = await r.stop(), size = await measure(blob);
          // The camera is asked for a small picture, but some phones record a sharper one
          // anyway. tooSharp tells the page to pass the clip through convert() as well.
          // (H.264 is easy work for the frame up to 1280; WebM is not, so it stays at 960.)
          var most = kind.ext === 'mp4' ? 1280 : MAX_SIDE;
          return { blob: blob, seconds: Math.max(1, Math.round(seconds)), type: kind.type, ext: kind.ext, width: size.width, height: size.height,
                   trimmed: false, tooSharp: Math.max(size.width, size.height) > most && canConvert() };
        } finally { handle.close(); }
      },
      // Lets go of the camera and the microphone (the light on the phone goes out).
      close: function () {
        clearInterval(timer); timer = null;
        if (rec) { rec.drop(); rec = null; }
        if (stream) { stopTracks(stream); stream = null; }
        handle.recording = false;
        try { preview.pause(); preview.srcObject = null; } catch (e) {}
      }
    };
    await show(handle.facing);
    return handle;
  }

  // ---- choose a video: play it here and record it again, small ----
  // It runs at the speed of the video itself: a 30 second clip takes 30 seconds.
  function convert(file, opts) {
    opts = opts || {};
    var cancelled = false, fail = null, undo = [];
    function cleanup() { while (undo.length) { try { undo.pop()(); } catch (e) {} } }

    var promise = (async function () {
      var kind = pickType();
      if (!kind || !canConvert()) throw plain('This device cannot get a video ready here. Try "Record a video" instead.');
      var unreadable = 'This is not a video this device can read. Try another one, or record a new one.';

      var url = URL.createObjectURL(file); undo.push(function () { URL.revokeObjectURL(url); });
      var v = document.createElement('video');
      v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.controls = false;
      (opts.holder || document.body).appendChild(v);
      if (!opts.holder) { v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'; }
      undo.push(function () { v.pause(); v.removeAttribute('src'); v.load(); if (v.parentNode) v.parentNode.removeChild(v); });
      v.src = url;
      await new Promise(function (res, rej) {
        var t = setTimeout(function () { rej(plain(unreadable)); }, 20000);
        v.onloadeddata = function () { clearTimeout(t); res(); };
        v.onerror = function () { clearTimeout(t); rej(plain(unreadable)); };
        fail = function (e) { clearTimeout(t); rej(e); };
      });
      if (!v.videoWidth || !v.videoHeight) throw plain(unreadable);   // sound only, or a kind this phone cannot show

      var size = fitSize(v.videoWidth, v.videoHeight);
      var long = isFinite(v.duration) && v.duration > 0 ? v.duration : (opts.seconds || 0);   // a fresh recording often cannot say how long it is
      var limit = long ? Math.min(long, MAX_SECONDS) : MAX_SECONDS;
      if (opts.onLength) opts.onLength(long);

      // The clip's sound goes into the recording, not out of the phone's speaker.
      var tracks = [], ac = null;
      try {
        var AC = global.AudioContext || global.webkitAudioContext;
        ac = new AC(); undo.push(function () { ac.close(); });
        var out = ac.createMediaStreamDestination();
        ac.createMediaElementSource(v).connect(out);
        if (ac.state === 'suspended') await Promise.race([ac.resume(), new Promise(function (r) { setTimeout(r, 800); })]);
        if (ac.state === 'suspended') throw plain('tap', { needsTap: true });
        tracks = out.stream.getAudioTracks();
      } catch (e) {
        if (e && e.needsTap) throw e;
        tracks = [];   // no sound could be taken: the picture still goes
      }

      try { await v.play(); }
      catch (e) {
        if (e && e.name === 'NotAllowedError') throw plain('tap', { needsTap: true });
        throw plain(unreadable);
      }
      if (cancelled) throw plain('cancelled', { cancelled: true });

      var p = pump(v, size); undo.push(function () { p.stop(); stopTracks(p.stream); });
      var rec = recorder(new MediaStream(p.stream.getVideoTracks().concat(tracks)), kind);
      undo.push(function () { rec.drop(); });
      rec.start();

      // Watch it play to the end, or to the limit.
      var reachedLimit = false;
      await new Promise(function (res, rej) {
        var last = -1, lastMoved = Date.now();
        fail = rej;
        var watch = setInterval(function () {
          var t = v.currentTime || 0;
          if (t !== last) { last = t; lastMoved = Date.now(); }
          if (opts.onProgress) opts.onProgress(Math.max(0, Math.min(1, t / limit)));
          if (t >= MAX_SECONDS) { reachedLimit = true; clearInterval(watch); res(); }
          else if (v.ended) { clearInterval(watch); res(); }
          else if (document.hidden) { clearInterval(watch); rej(plain('The video stopped because this page was put away. Keep it open and try again.')); }
          else if (Date.now() - lastMoved > 8000) { clearInterval(watch); rej(plain(unreadable)); }
        }, 100);
        undo.push(function () { clearInterval(watch); });
        v.onended = function () { clearInterval(watch); res(); };
        v.onerror = function () { clearInterval(watch); rej(plain(unreadable)); };
      });
      var seconds = Math.min(MAX_SECONDS, v.currentTime || limit);
      v.pause(); p.draw();
      var blob = await rec.stop();
      if (opts.onProgress) opts.onProgress(1);
      return { blob: blob, seconds: Math.max(1, Math.round(seconds)), type: kind.type, ext: kind.ext, width: size.width, height: size.height,
               trimmed: reachedLimit || long > MAX_SECONDS + 0.5 };
    })();

    var done = promise.then(function (clip) { cleanup(); if (cancelled) throw plain('cancelled', { cancelled: true }); return clip; },
                            function (e) { cleanup(); throw cancelled ? plain('cancelled', { cancelled: true }) : e; });
    return {
      promise: done,
      cancel: function () { if (cancelled) return; cancelled = true; if (fail) fail(plain('cancelled', { cancelled: true })); cleanup(); }
    };
  }

  var api = global.PorchVideo = {
    MAX_SECONDS: MAX_SECONDS, MAX_SIDE: MAX_SIDE, only: null,
    pickType: pickType, canRecord: canRecord, canConvert: canConvert, camera: camera, convert: convert
  };
})(window);
