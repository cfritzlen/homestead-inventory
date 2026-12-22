/*
  frame-ui.js — FRAME. Her side of the experience, and the one public object: window.Porch.
  Holds: stage scaling, the clock and weather line, the cardinal delivery sequence,
  the panels (voice note, postcard, video, written note, recording a reply, the bell, earlier
  letters, Pollyanna Press), the soft chime, and pause-when-hidden.
  Depends only on MP.astro, MP.art, MP.scene, MP.fx and MP.recorder. It never reads the
  phone or the simulator; they (or a real host page) talk to it through window.Porch:

    Porch.deliver(msg)          msg = { id, from, body, photos: [url...], voice: url|null, seconds,
                                        video: url|null, videoSeconds, loadVideo }
                                Yeti notices, the cardinal flies in and lands with a letter.
                                A video is a small MP4 (H.264) or WebM (VP8/VP9) clip. loadVideo is
                                optional: a function that returns a Promise of the video's url, used
                                when video is not there yet or has stopped working (see porch-data.js).
    Porch.setLetters(list)      earlier letters; same shape plus sentAt (Date or ISO string)
    Porch.setConditions(c)      c = { date, season, weather, tempF }. date may be a Date, or
                                { y, m, d, minutes } in Millerton clock time, or null for the
                                real time. Any field left out keeps its value.
    Porch.getConditions()       current conditions plus today's sunrise and sunset
    Porch.setPress(edition)     { id, date, edition, headline, body: [paragraphs], source, briefs: [{headline, text, source}],
                                  note, signed, sample, read }  (briefs or note fills the side column)
    Porch.setEditions(list)     earlier editions (same shape)
    Porch.setCalendar(list)     her own days on the month calendar (a tap on the clock):
                                [{ id, date: 'YYYY-MM-DD', title, kind: 'visit'|'birthday'|'appointment'|'other', yearly }]
                                Holidays are worked out here and need nothing from the host.
    Porch.estimateTempF(season, weather, minutes, date)
    Porch.treats()              the same as a tap on Blue's dish: treats drop in and the cat
                                comes to eat them (false while treats are still in the dish)
  Callbacks a host page may set (all optional):
    Porch.onLanded(id)  Porch.onOpened(id)  Porch.onHello(id)  (id is null when she starts it)
    Porch.onVoiceReply(id, blobOrNull, seconds)  Porch.onLettersOpen()  Porch.onPressOpen()
    Porch.onCalendarAdd(item, done)   she added a day: save it, then done(the saved item) or done(null)
    Porch.onCalendarRemove(id, done)  she took one away: then done(true) or done(false)
    Porch.onCalendarSay(blob, seconds, done)  she said it instead of typing: done(the words, or '')
    With neither set (the prototype), her days are kept on this page only.

  body.play-only (the kids' play porch, kids-porch.html): the scene, the clock and the
  weather line only. The cardinal, the note bar, the bell, the letterbox, the paper's
  ticket, the forecast and the calendar are not wired up, and deliver, setLetters and setPress do
  nothing, so no panel can open and nothing can be sent. frame.css hides them.
  body.play-only.play-notes: the kids' porch as the other end of hers. The cardinal, the
  note bar, the bell and the letterbox work (the page decides what they carry: her notes
  come in, the kids' go out to her frame); the paper, the forecast, the calendar and her
  notebook stay away. Porch.bellTo is the line under "Send a cardinal" (who it goes to).

  Weather: the real build will fetch Open-Meteo on the device (or from the family app) and
  pass { weather, tempF } here through Porch.setConditions. No network calls are made here.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};
  var A = MP.astro, I = MP.art.icons, S;
  var stage, holder, panels, clockTime, clockDate, clockNote, wxIcon, wxText, noteBar, ticket;
  var cond = { live: true, y: 2026, m: 12, d: 20, minutes: 600, season: null, weather: null, tempF: null };
  var info = { alt: 0, morning: true, times: null };
  var interacted = false, audioCtx = null, reduced = false;
  var playOnly = !!document.body && document.body.classList.contains('play-only');
  var notes = !playOnly || document.body.classList.contains('play-notes');   // letters come and go here

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function call(name) {
    var fn = Porch[name];
    if (typeof fn === 'function') {
      try { fn.apply(null, Array.prototype.slice.call(arguments, 1)); } catch (e) { /* host errors stay with the host */ }
    }
  }
  function possessive(name) { return name + '\u2019s'; }
  function fmt(s) { return MP.recorder.fmt(s); }
  function kindOf(msg) {
    if (msg.video || msg.loadVideo) return 'video';
    if (msg.photos && msg.photos.length) return 'postcard';
    if (msg.voice || msg.seconds > 0) return 'voice';
    return 'note';
  }
  function kindLabel(msg) {
    var k = kindOf(msg);
    return k === 'video' ? 'A video from ' + msg.from : k === 'postcard' ? 'A postcard from ' + msg.from : k === 'voice' ? 'A note from ' + msg.from : 'A letter from ' + msg.from;
  }
  function normalize(msg) {
    var m = {};
    for (var k in msg) m[k] = msg[k];
    m.id = m.id || ('m' + Date.now() + Math.floor(Math.random() * 1000));
    m.from = m.from || 'the family';
    m.body = m.body || '';
    m.photos = (m.photos || []).slice(0, 3);
    m.voice = m.voice || null;
    m.seconds = m.seconds || 0;
    m.video = m.video || null;
    m.videoSeconds = m.videoSeconds || 0;
    return m;
  }

  // ---------- the soft chime (only after she or someone has tapped the page) ----------
  function chime() {
    if (!interacted) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var now = audioCtx.currentTime, notes = [1318.5, 1760, 2093];
      for (var i = 0; i < notes.length; i++) {
        var o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = now + i * 0.16;
        o.type = 'sine'; o.frequency.value = notes[i];
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(t); o.stop(t + 1.2);
      }
    } catch (e) { /* no sound */ }
  }

  // ---------- conditions and the clock ----------
  function estimateTempF(season, weather, minutes, date) {
    var base = { winter: 26, spring: 54, summer: 77, autumn: 52 }[season] || 50;
    var swing = { winter: 7, spring: 9, summer: 9, autumn: 9 }[season] || 8;
    var t = base + swing * Math.cos((minutes - 900) / 1440 * 2 * Math.PI);
    var mod = { clear: 0, partly: -1, overcast: -3, mist: -2, rain: -5, storm: -4, snow: -3 }[weather] || 0;
    t += mod;
    if (weather === 'snow') t = Math.min(t, 31);
    if (weather === 'rain' && season === 'winter') t = Math.max(t, 34);
    return Math.round(t);
  }

  function readLive() {
    var n = A.nowInMillerton();
    cond.y = n.y; cond.m = n.m; cond.d = n.d; cond.minutes = n.minutes;
  }

  function setConditions(c) {
    c = c || {};
    if ('date' in c) {
      if (c.date === null) { cond.live = true; readLive(); }
      else if (c.date instanceof Date) {
        cond.live = false;
        try {
          var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(c.date), o = {};
          for (var i = 0; i < p.length; i++) o[p[i].type] = p[i].value;
          cond.y = +o.year; cond.m = +o.month; cond.d = +o.day; cond.minutes = (+o.hour % 24) * 60 + (+o.minute);
        } catch (e) {
          cond.y = c.date.getFullYear(); cond.m = c.date.getMonth() + 1; cond.d = c.date.getDate();
          cond.minutes = c.date.getHours() * 60 + c.date.getMinutes();
        }
      } else {
        cond.live = false;
        cond.y = c.date.y; cond.m = c.date.m; cond.d = c.date.d; cond.minutes = c.date.minutes;
      }
    }
    if (c.season) cond.season = c.season;
    if (c.weather) cond.weather = c.weather;
    if ('tempF' in c) cond.tempF = c.tempF;
    if ('ground' in c) cond.ground = c.ground;           // 'snow', 'bare' or null (not known: go by the calendar)
    if ('ice' in c) cond.ice = c.ice;                    // the pond: true, false or null
    dirty = true;
  }

  function current() {
    var season = cond.season || A.seasonOf(cond.m);
    var weather = cond.weather || (season === 'winter' ? 'snow' : 'clear');
    var tempF = cond.tempF == null ? estimateTempF(season, weather, cond.minutes) : cond.tempF;
    return { y: cond.y, m: cond.m, d: cond.d, minutes: cond.minutes, season: season, weather: weather, tempF: tempF, live: cond.live,
             ground: cond.ground || null, ice: cond.ice == null ? null : !!cond.ice };
  }

  var lastText = '';
  function renderText(c) {
    var night = info.alt < -3;
    var t = A.fmtTime(c.minutes), d = A.fmtDate(c.y, c.m, c.d);
    var w = c.weather + (night ? 'n' : 'd');
    var key = t + d + w + c.tempF + '|' + calVersion;
    if (key === lastText) return;
    lastText = key;
    clockTime.textContent = t;
    clockDate.textContent = d;
    if (clockNote) clockNote.textContent = calToday(c);   // a holiday, a visit, a birthday: whatever today holds
    wxIcon.innerHTML = I.wx(c.weather, night);
    wxText.textContent = 'Millerton \u00b7 ' + c.tempF + '\u00b0F';
    // Pollyanna Press is most prominent in the morning, quieter later, always there
    var morning = c.minutes >= (info.times ? info.times.sunrise - 60 : 360) && c.minutes < 720;
    ticket.className = morning ? 'morning' : (night ? 'quiet night' : 'quiet');
  }

  // ---------- main loop ----------
  var dirty = true, lastTs = 0, lastLive = 0, loopId = null, hidden = false;
  function loop(ts) {
    loopId = null;
    if (hidden) return;
    var dt = lastTs ? Math.min(1, (ts - lastTs) / 1000) : 0;
    if (cond.live && ts - lastLive > 1000) { lastLive = ts; readLive(); dirty = true; }
    // run the scene at most every 200 ms unless something changed; snow builds on real time
    if (dirty || ts - lastTs > 200) {
      var c = current();
      info = S.update(c, dt);
      renderText(c);
      lastTs = ts; dirty = false;
    }
    loopId = true; MP.nextFrame(loop);
  }

  function onVisibility() {
    hidden = document.hidden;
    if (hidden) stopVideo(false);
    stage.classList.toggle('paused', hidden);
    MP.fx.pause(hidden);
    if (!hidden && !loopId) { lastTs = 0; loopId = true; MP.nextFrame(loop); }
  }

  // ---------- fitting the 1920x1080 stage into its holder ----------
  function fit() {
    if (!holder || !stage) return;
    var w = holder.clientWidth, h = holder.clientHeight;
    var frameOnly = document.body.classList.contains('frame-only');
    var s = frameOnly ? Math.min(w / 1920, h / 1080) : w / 1920;
    if (!frameOnly) holder.style.height = Math.round(1080 * s) + 'px';
    var ox = frameOnly ? (w - 1920 * s) / 2 : 0, oy = frameOnly ? (h - 1080 * s) / 2 : 0;
    stage.style.transform = 'translate(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px) scale(' + s.toFixed(5) + ')';
  }

  // ---------- the delivery sequence ----------
  var flow = { state: 'idle', msg: null, queue: [], linger: null };
  var letters = [];

  function deliver(msg) {
    if (!notes) return;
    flow.queue.push(normalize(msg));
    pump();
    if (noteBar && flow.state === 'waiting') showMore();   // one arrived while another waits on the rail
  }

  function pump() {
    if (!flow.queue.length) return;
    if (flow.state === 'lingering') { clearTimeout(flow.linger); birdLeaves(false, function () { pump(); }); return; }
    if (flow.state !== 'idle') return;
    var msg = flow.queue.shift();
    flow.msg = msg; flow.state = 'incoming';
    S.yeti.hold('alert'); // Yeti hears it first
    setTimeout(function () {
      flow.state = 'flying';
      S.bird.flyIn(true, function () {
        S.bird.setDown();
        flow.state = 'waiting';
        S.yeti.hold('watching');
        // the cardinal sings as he lands, unless she is in the middle of a video or a voice note
        if (!listening()) { if (MP.sound) MP.sound.arrive(); else chime(); }
        showBar(msg);
        call('onLanded', msg.id);
      });
    }, reduced ? 300 : 2400);
  }

  function birdLeaves(carry, done) {
    flow.state = 'leaving';
    S.yeti.hold('farewell');
    S.bird.flyOut(carry, function () {
      setTimeout(function () { S.yeti.release(); }, 1400);
      flow.state = 'idle'; flow.msg = null;
      if (done) done(); else pump();
    });
  }

  function linger() {
    // she closed the letter without replying: he stays a little while, then goes home
    flow.state = 'lingering';
    S.bird.clearRail();
    clearTimeout(flow.linger);
    flow.linger = setTimeout(function () { if (flow.state === 'lingering') birdLeaves(false); }, 25000);
  }

  function showBar(msg) {
    var k = kindOf(msg);
    document.getElementById('noteBarText').textContent = kindLabel(msg);
    document.getElementById('noteBarWave').innerHTML = k === 'voice' ? waveHtml(msg.id, 26, 'mini') : '';
    document.getElementById('noteBarTime').textContent = k === 'voice' ? fmt(msg.seconds) : (k === 'video' && msg.videoSeconds) ? fmt(msg.videoSeconds) : '';
    noteBar.className = 'kind-' + k;
    showMore();
  }
  // A small tag on the bar's top edge when more are waiting behind this one. They still
  // come one at a time; this only tells her the cardinal has more to bring.
  function showMore() {
    var tag = noteBar.querySelector('.nb-more'), n = flow.queue.length;
    if (!tag) { tag = document.createElement('span'); tag.className = 'nb-more'; noteBar.appendChild(tag); }
    tag.textContent = n ? (n === 1 ? '1 more waiting' : n + ' more waiting') : '';
    tag.style.display = n ? '' : 'none';
  }
  function hideBar() { noteBar.className = 'hidden'; }

  function openWaiting() {
    if (flow.state === 'waiting') {
      flow.state = 'open';
      hideBar();
      S.bird.clearRail();
      addLetter(flow.msg);
      openMessage(flow.msg, 'live');
      call('onOpened', flow.msg.id);
    } else if (flow.state === 'lingering' && flow.msg) {
      clearTimeout(flow.linger);
      flow.state = 'open';
      openMessage(flow.msg, 'live');
    }
  }

  function addLetter(msg) {
    var m = normalize(msg);
    // no date given: use the frame's own date (the real one, or the simulator's)
    m.sentAt = m.sentAt || new Date(cond.y, cond.m - 1, cond.d, Math.floor(cond.minutes / 60), Math.round(cond.minutes % 60));
    letters = [m].concat(letters.filter(function (x) { return x.id !== m.id; }));
    S.setLettersVisible(letters.length > 0);
  }

  function setLetters(list) {
    if (!notes) return;
    letters = (list || []).map(normalize);
    S.setLettersVisible(letters.length > 0);
  }

  // ---------- waveform ----------
  function waveHtml(seed, n, cls) {
    var r = MP.art.rng(String(seed).split('').reduce(function (a, c) { return a + c.charCodeAt(0); }, 7)), out = '';
    for (var i = 0; i < n; i++) {
      var env = Math.sin(Math.PI * (i + 0.5) / n);
      var h = 0.18 + env * (0.3 + r() * 0.7);
      out += '<span class="bar" style="height:' + Math.round(h * 100) + '%"><i style="animation-delay:-' + (r() * 0.9).toFixed(2) + 's"></i></span>';
    }
    return '<span class="wave ' + (cls || '') + '">' + out + '</span>';
  }

  // Playback: a real voice URL plays through an Audio element; otherwise it is simulated
  var player = null;
  function stopPlayer() {
    if (!player) return;
    clearInterval(player.timer);
    if (player.audio) { try { player.audio.pause(); } catch (e) { /* ignore */ } }
    if (player.wave) player.wave.classList.remove('playing');
    player = null;
  }
  function play(msg, root) {
    stopPlayer();
    stopVideo(false);
    var wave = root.querySelector('.wave'), timeEl = root.querySelector('.play-time'), btn = root.querySelector('[data-act="play"]');
    var bars = wave ? wave.querySelectorAll('.bar') : [];
    var total = msg.seconds || 20, t0 = Date.now(), audio = null;
    if (msg.voice) {
      try {
        audio = new Audio(msg.voice);
        var pr = audio.play();
        if (pr && pr.catch) pr.catch(function () { audio = null; if (player) player.audio = null; });
      } catch (e) { audio = null; }
    }
    player = { audio: audio, wave: wave, timer: null };
    if (wave) wave.classList.add('playing');
    if (btn) { btn.innerHTML = '<span class="ic">' + I.pause + '</span><span>Pause</span>'; btn.setAttribute('data-act', 'pause'); }
    player.timer = setInterval(function () {
      var el = audio && !isNaN(audio.currentTime) ? audio.currentTime : (Date.now() - t0) / 1000;
      var dur = audio && isFinite(audio.duration) && audio.duration > 0 ? audio.duration : total;
      var p = Math.min(1, el / dur);
      for (var i = 0; i < bars.length; i++) bars[i].classList.toggle('on', i / bars.length <= p);
      if (timeEl) timeEl.textContent = fmt(el) + ' / ' + fmt(dur);
      if (p >= 1 || (audio && audio.ended)) {
        stopPlayer();
        if (btn) { btn.innerHTML = '<span class="ic">' + I.again + '</span><span>Play again</span>'; btn.setAttribute('data-act', 'play'); }
      }
    }, 100);
  }

  // ---------- a video ----------
  // One <video> at a time, with no small built-in controls: the whole picture is the
  // button. Tap to play, tap again to pause, "Play again" at the end. It is let go
  // of (so the tablet gets its memory back) whenever the panel closes or changes.
  var vid = null;   // { el, box, area, msg, timer, retried, failed, wantPlay }
  function listening() { return !!player || !!(vid && vid.el && !vid.el.paused && !vid.el.ended); }
  function stopVideo(letGo) {
    if (!vid) return;
    vid.wantPlay = false;
    try { vid.el.pause(); } catch (e) { /* ignore */ }
    if (letGo) {
      clearInterval(vid.timer);
      try { vid.el.removeAttribute('src'); vid.el.load(); } catch (e2) { /* ignore */ }
      vid = null;
    }
  }
  function videoLook(v, state) {
    if (v.failed) return;
    v.box.className = 'vid-box sized ' + state;
    v.box.setAttribute('aria-label', state === 'playing' ? 'Pause the video' : 'Play the video');
    var big = v.box.querySelector('.vid-big');
    big.innerHTML = state === 'ended' ? '<span class="ic">' + I.again + '</span><span>Play again</span>' : '<span class="ic">' + I.play + '</span><span>Play</span>';
  }
  // Fit the picture's frame to the clip's own shape, so an upright clip stands upright
  // and nothing is stretched. (Done here in numbers: the tablet's browser is too old
  // for the CSS that would do it.)
  function sizeVideo(v) {
    var w = v.el.videoWidth, h = v.el.videoHeight;
    if (!w || !h) return;
    var card = v.area.parentNode;
    if (w / h < 0.9) card.classList.add('tall'); else card.classList.remove('tall');
    var aw = v.area.clientWidth - 16, ah = v.area.clientHeight - 16, k = Math.min(aw / w, ah / h);   // 16: the white border
    v.box.style.width = Math.round(w * k + 16) + 'px';
    v.box.style.height = Math.round(h * k + 16) + 'px';
    if (v.box.className.indexOf('sized') < 0) videoLook(v, 'ready');
  }
  function videoFailed(v) {
    v.failed = true; clearInterval(v.timer);
    try { v.el.removeAttribute('src'); v.el.load(); } catch (e) { /* ignore */ }
    v.area.innerHTML = '<p class="vid-sorry">This video cannot be shown just now.<br>It is kept safe, and will be here to try again later.</p>';
  }
  // The first time something goes wrong, fetch the clip afresh (it may have been let go
  // of to save memory); if that does not help, say so calmly.
  function videoTrouble(v) {
    if (v.failed) return;
    if (!v.retried && v.msg.loadVideo) { v.retried = true; videoSource(v, true); }
    else videoFailed(v);
  }
  function videoSource(v, afresh) {
    var want;
    try { want = (!afresh && v.msg.video) ? Promise.resolve(v.msg.video) : v.msg.loadVideo ? v.msg.loadVideo() : Promise.reject(new Error('no video')); }
    catch (e) { want = Promise.reject(e); }
    want.then(function (url) {
      if (vid !== v) return;
      v.msg.video = url; v.el.src = url;
      if (v.wantPlay) playVideo(v);
    }, function () { if (vid === v) videoFailed(v); });
  }
  function playVideo(v) {
    stopPlayer();
    v.wantPlay = true;
    if (!v.el.getAttribute('src')) return;   // still being fetched: it starts when it is here
    if (v.el.ended) { try { v.el.currentTime = 0; } catch (e) { /* plays from the start anyway */ } }
    var p;
    try { p = v.el.play(); } catch (e2) { videoTrouble(v); return; }
    if (p && p.catch) p.catch(function (err) {
      if (vid !== v || !err || err.name === 'AbortError') return;      // paused or closed first
      if (err.name === 'NotAllowedError') { v.wantPlay = false; return; }   // wants a tap: Play is still showing
      videoTrouble(v);
    });
  }
  function tapVideo() {
    var v = vid;
    if (!v || v.failed) return;
    if (!v.el.paused && !v.el.ended) { v.wantPlay = false; v.el.pause(); }
    else playVideo(v);
  }
  function setVideo(msg) {
    var area = panels.querySelector('.vid-area'), box = area.querySelector('.vid-box'), el = box.querySelector('video');
    var timeEl = box.querySelector('.vid-time'), line = box.querySelector('.vid-line i');
    var v = vid = { el: el, box: box, area: area, msg: msg, timer: null, retried: false, failed: false, wantPlay: false };
    function total() { return isFinite(el.duration) && el.duration > 0 ? el.duration : (msg.videoSeconds || 0); }
    function show() {
      var t = el.currentTime || 0, d = total();
      timeEl.textContent = d ? fmt(t) + ' / ' + fmt(d) : fmt(t);
      line.style.transform = 'scaleX(' + (d ? Math.min(1, t / d) : 0).toFixed(3) + ')';
    }
    el.addEventListener('loadedmetadata', function () { if (vid === v) { sizeVideo(v); show(); } });
    el.addEventListener('playing', function () { if (vid === v) videoLook(v, 'playing'); });
    el.addEventListener('pause', function () { if (vid === v && !el.ended) videoLook(v, 'paused'); });
    el.addEventListener('ended', function () { if (vid === v) { v.wantPlay = false; videoLook(v, 'ended'); show(); } });
    el.addEventListener('error', function () { if (vid === v && el.getAttribute('src')) videoTrouble(v); });
    v.timer = setInterval(function () { if (!el.paused) show(); }, 250);
    videoSource(v, false);
  }

  // ---------- panels ----------
  var openMsg = null, openMode = null, rec = null, recResult = null;

  function closePanels() {
    stopPlayer();
    stopVideo(true);
    if (rec) { rec.cancel(); rec = null; }
    calSpeakOff();
    nbOff();
    recResult = null;
    panels.innerHTML = '';
    stage.classList.remove('panel-open');
    stopListen();
  }
  function showPanel(html, cls) {
    stopPlayer();
    stopVideo(true);
    panels.innerHTML = '<div class="overlay ' + (cls || '') + '">' + html + '</div>';
    stage.classList.add('panel-open');
  }
  function backBtn(act) {
    return '<button type="button" class="back-btn" data-act="' + (act || 'back') + '" aria-label="Back">' + I.back + '</button>';
  }

  function actionsHtml(mode) {
    if (mode === 'archive') return '';
    return '<div class="actions">' +
      '<button type="button" class="btn gold" data-act="hello"><span class="ic bird">' + I.bird('#b81d25') + '</span><span>Send a hello back</span></button>' +
      '<button type="button" class="btn outline" data-act="record"><span class="ic">' + I.mic + '</span><span>Record a reply</span></button></div>';
  }

  function voiceBlock(msg, big) {
    return '<div class="voice-row ' + (big ? 'big' : '') + '">' +
      '<button type="button" class="play-btn" data-act="play" aria-label="Play"><span class="ic">' + I.play + '</span><span>Play</span></button>' +
      waveHtml(msg.id, big ? 46 : 40) +
      '<span class="play-time">0:00 / ' + fmt(msg.seconds || 20) + '</span></div>';
  }

  function openMessage(msg, mode) {
    openMsg = msg; openMode = mode;
    var k = kindOf(msg), html;
    var back = backBtn(mode === 'archive' ? 'lettersBack' : 'back');
    if (k === 'video') {
      // The picture large, with one big Play on it. A wide clip sits under the heading;
      // an upright one stands at the left with the words beside it (sizeVideo decides).
      var th = '';
      for (var j = 0; j < msg.photos.length; j++) {
        th += '<button type="button" class="photo" data-act="photo" data-i="' + j + '" aria-label="Look closer"><img src="' + esc(msg.photos[j]) + '" alt=""></button>';
      }
      html = back + '<section class="postcard video-card">' +
        '<h2>A video from ' + esc(msg.from) + '</h2>' +
        '<div class="vid-area"><p class="vid-wait">One moment…</p>' +
        '<div class="vid-box" data-act="video" role="button" aria-label="Play the video">' +
        '<video playsinline webkit-playsinline preload="auto"></video>' +
        '<span class="vid-big"></span><span class="vid-time"></span><span class="vid-line"><i></i></span></div></div>' +
        '<div class="vid-rest">' + (msg.body ? '<p class="pc-words' + (msg.body.length > 110 ? ' long' : '') + '">' + esc(msg.body) + '</p>' : '') +
        '<div class="pc-bottom">' + (th ? '<div class="vid-thumbs">' + th + '</div>' : '') +
        ((msg.voice || msg.seconds > 0) ? voiceBlock(msg, false) : '') +
        '<div class="act-area">' + actionsHtml(mode) + '</div></div></div></section>';
      showPanel(html, 'center');
      setVideo(msg);
    } else if (k === 'voice') {
      html = back + '<section class="green-panel">' +
        '<div class="gp-sun">' + I.sunFace(120) + '</div><div class="gp-moon">' + I.moonFace(110) + '</div>' +
        '<h2>' + esc(possessive(msg.from)) + ' note</h2>' +
        '<div class="gp-rule"><span></span>' + I.star(26) + '<span></span></div>' +
        voiceBlock(msg, true) +
        (msg.body ? '<p class="gp-words">\u201c' + esc(msg.body) + '\u201d</p>' : '') +
        '<div class="act-area">' + actionsHtml(mode) + '</div></section>';
      showPanel(html, 'side');
    } else if (k === 'postcard') {
      var ph = '';
      for (var i = 0; i < msg.photos.length; i++) {
        ph += '<button type="button" class="photo" data-act="photo" data-i="' + i + '" aria-label="Look closer"><img src="' + esc(msg.photos[i]) + '" alt=""></button>';
      }
      html = back + '<section class="postcard n' + msg.photos.length + '">' +
        '<div class="pc-corner left">' + sprig() + '</div><div class="pc-corner right">' + sprig(true) + '</div>' +
        '<div class="pc-stars">' + I.star(22) + I.star(34) + I.star(18) + '</div>' +
        '<h2>A postcard from ' + esc(msg.from) + '</h2>' +
        '<div class="photos">' + ph + '</div>' +
        (msg.body ? '<p class="pc-words">' + esc(msg.body) + '</p>' : '') +
        '<div class="pc-bottom">' + ((msg.voice || msg.seconds > 0) ? voiceBlock(msg, false) : '') +
        '<div class="act-area">' + actionsHtml(mode) + '</div></div></section>';
      showPanel(html, 'center');
    } else {
      html = back + '<section class="paper">' +
        '<div class="paper-date">' + esc(msg.sentAt ? dateLine(msg.sentAt) : A.fmtDate(cond.y, cond.m, cond.d)) + '</div>' +
        '<p class="hand">' + esc(msg.body) + '</p>' +
        '<p class="hand sig">\u2014 ' + esc(msg.from) + '</p>' +
        '<div class="act-area">' + actionsHtml(mode) + '</div></section>';
      showPanel(html, 'center');
    }
    markLongWords();
  }

  // A long note scrolls inside its own space, so the pictures and the reply buttons keep
  // theirs. When there is more below, the words fade out at the bottom and a gold bar
  // shows at the side; the fade goes once she has reached the end.
  function markLongWords() {
    var els = panels.querySelectorAll('.pc-words, .gp-words, .paper .hand:not(.sig)');
    for (var i = 0; i < els.length; i++) (function (el) {
      function look() {
        var more = el.scrollHeight - el.clientHeight > 6;
        el.classList.toggle('scrolls', more);
        el.classList.toggle('at-end', more && el.scrollTop + el.clientHeight >= el.scrollHeight - 6);
      }
      el.addEventListener('scroll', look);
      look();
      setTimeout(look, 700);      // again once the pictures and the handwriting font have settled
    })(els[i]);
  }

  function dateLine(d) {
    try {
      var dt = d instanceof Date ? d : new Date(d);
      return A.MONTHS[dt.getMonth()] + ' ' + dt.getDate();
    } catch (e) { return ''; }
  }

  function sprig(flip) {
    return '<svg viewBox="0 0 160 120" aria-hidden="true"' + (flip ? ' style="transform:scaleX(-1)"' : '') + '>' +
      '<path d="M10,110 C40,80 80,50 150,20" stroke="#4d3a22" stroke-width="3" fill="none"/>' +
      '<g stroke="#2f5a3a" stroke-width="3" stroke-linecap="round">' +
      [20, 34, 48, 62, 76, 90, 104, 118, 132].map(function (x, i) {
        var y = 110 - (x - 10) * 0.66, l = 16 - i * 0.6;
        return '<path d="M' + x + ',' + y.toFixed(0) + ' l' + (-l * 0.4).toFixed(1) + ',' + (-l).toFixed(1) + ' M' + x + ',' + y.toFixed(0) + ' l' + (l).toFixed(1) + ',' + (l * 0.3).toFixed(1) + '"/>';
      }).join('') + '</g>' +
      '<circle cx="56" cy="86" r="5" fill="#a5281c"/><circle cx="64" cy="90" r="4.5" fill="#b8321e"/><circle cx="60" cy="80" r="4" fill="#a5281c"/>' +
      '<ellipse cx="96" cy="72" rx="8" ry="11" fill="#7a5130" transform="rotate(30 96 72)"/></svg>';
  }

  // recording a reply (from a message, or from the bell)
  function startRecording(area, forWhom) {
    if (rec) return;
    stopPlayer();
    stopVideo(false);
    area.innerHTML = '<div class="recording"><span class="rec-dot"></span><span class="rec-label">Recording</span><span class="rec-time">0:00</span>' +
      '<button type="button" class="btn red" data-act="stop">Stop</button></div>';
    var timeEl = area.querySelector('.rec-time');
    rec = MP.recorder.start(function (s) { timeEl.textContent = fmt(s); });
    rec.onAutoStop = function () { stopRecording(area, forWhom); };
  }
  function stopRecording(area, forWhom) {
    if (!rec) return;
    var h = rec; rec = null;
    area.innerHTML = '<div class="recording"><span class="rec-label">One moment</span></div>';
    h.stop().then(function (r) {
      recResult = r;
      area.innerHTML = '<div class="ready"><p>Your voice note is ready. ' + fmt(r.seconds) + '</p>' +
        '<div class="actions"><button type="button" class="btn gold" data-act="sendReply" data-for="' + forWhom + '"><span class="ic bird">' + I.bird('#b81d25') + '</span><span>Send it with the cardinal</span></button>' +
        '<button type="button" class="btn outline" data-act="redo" data-for="' + forWhom + '"><span class="ic">' + I.again + '</span><span>Start over</span></button></div></div>';
    });
  }

  function sendHello(id) {
    closePanels();
    if (id !== null && flow.msg && (flow.state === 'open' || flow.state === 'lingering')) {
      clearTimeout(flow.linger);
      S.bird.pickUp();
      birdLeaves(true);
      call('onHello', id);
    } else {
      herOwnFlight();
      call('onHello', null);
    }
  }

  function sendReply(id) {
    var r = recResult || { seconds: 0, blob: null, url: null };
    recResult = null;
    closePanels();
    if (id !== null && flow.msg && (flow.state === 'open' || flow.state === 'lingering')) {
      clearTimeout(flow.linger);
      S.bird.pickUp();
      birdLeaves(true);
    } else herOwnFlight();
    call('onVoiceReply', id, r.blob || null, r.seconds);
  }

  // She starts one herself: the cardinal comes for it, then carries it away
  function herOwnFlight() {
    if (flow.state === 'lingering') { clearTimeout(flow.linger); S.bird.pickUp(); birdLeaves(true); return; }
    flow.state = 'collecting';
    S.yeti.hold('alert');
    S.bird.flyIn(false, function () {
      S.yeti.hold('watching');
      setTimeout(function () { S.bird.pickUp(); birdLeaves(true); }, 1600);
    });
  }

  function openBell() {
    var waiting = flow.state === 'waiting';
    var busy = flow.state === 'incoming' || flow.state === 'flying' || flow.state === 'leaving' || flow.state === 'collecting';
    var body;
    if (waiting) {
      body = '<p class="gp-sub">A letter is waiting for you first.</p><div class="actions"><button type="button" class="btn gold" data-act="openWaiting"><span>Open it</span></button></div>';
    } else if (busy) {
      body = '<p class="gp-sub">The cardinal is on the wing. Ring again in a moment.</p>';
    } else {
      body = '<p class="gp-sub">' + esc(Porch.bellTo || 'to the family') + '</p>' +
        '<div class="act-area"><div class="actions">' +
        '<button type="button" class="btn gold" data-act="bellHello"><span class="ic bird">' + I.bird('#b81d25') + '</span><span>Send a hello</span></button>' +
        '<button type="button" class="btn outline" data-act="bellRecord"><span class="ic">' + I.mic + '</span><span>Record a voice note</span></button></div></div>';
    }
    showPanel(backBtn() + '<section class="green-panel bell-panel">' +
      '<div class="gp-sun">' + I.sunFace(120) + '</div><div class="gp-moon">' + I.moonFace(110) + '</div>' +
      '<h2>Send a cardinal</h2><div class="gp-rule"><span></span>' + I.star(26) + '<span></span></div>' + body + '</section>', 'side');
  }

  function openLetters() {
    call('onLettersOpen');
    var rows = '';
    if (!letters.length) rows = '<p class="empty">No letters yet. They will gather here.</p>';
    for (var i = 0; i < letters.length; i++) {
      var m = letters[i], k = kindOf(m);
      var what = k === 'video' ? 'A video' + (m.videoSeconds ? ', ' + fmt(m.videoSeconds) : '') : k === 'postcard' ? 'A postcard' + (m.photos.length > 1 ? ', ' + m.photos.length + ' pictures' : '') : k === 'voice' ? 'A voice note, ' + fmt(m.seconds) : 'A letter';
      rows += '<button type="button" class="letter-row" data-act="openLetter" data-i="' + i + '">' +
        '<span class="lr-seal"></span><span class="lr-from">' + esc(m.from) + '</span>' +
        '<span class="lr-what">' + esc(what) + '</span><span class="lr-date">' + esc(dateLine(m.sentAt)) + '</span></button>';
    }
    showPanel(backBtn() + '<section class="letters"><h2>Earlier letters</h2><div class="gp-rule ink"><span></span>' + I.star(22, '#9a7a3a') + '<span></span></div>' +
      '<div class="letter-list">' + rows + '</div></section>', 'center');
  }

  // ---------- Pollyanna Press ----------
  var press = null, editions = [];
  function setPress(e) {
    if (playOnly) return;
    var was = press && (press.id || press.date);
    press = e ? JSON.parse(JSON.stringify(e)) : null;
    if (press && e.loadAudio) press.loadAudio = e.loadAudio;      // a function does not survive the copy
    if (press && e.loadAudioFull) press.loadAudioFull = e.loadAudioFull;
    if (!ticket) return;
    ticket.style.display = press ? '' : 'none';
    if (press && press.read) ticket.classList.add('read');
    else if (press && (press.id || press.date) !== was) ticket.classList.remove('read');   // a new edition is unread
  }
  function setEditions(list) { editions = list || []; }

  // Beside the lead story: the day's short items, or a family member's note.
  function pressAside(ed) {
    var i, b, h = '';
    if (ed.briefs && ed.briefs.length) {
      for (i = 0; i < ed.briefs.length; i++) {
        b = ed.briefs[i];
        h += '<div class="brief"><h3>' + esc(b.headline) + '</h3><p>' + esc(b.text) + '</p>' +
          srcLine(b.source, b.url, false) + '</div>';
      }
      return '<aside class="why also"><div class="why-label">Also good today</div>' + h + '</aside>';
    }
    if (!ed.note) return '';
    return '<aside class="why"><div class="why-label">Why I chose this</div><p class="hand">' + esc(ed.note) + '</p>' +
      (ed.signed ? '<p class="hand sig">\u2014 ' + esc(ed.signed) + '</p>' : '') + '</aside>';
  }
  // Where a story came from: the site's name and, for the lead, its whole address, so
  // anyone can look the original up. Only real web addresses are shown.
  function siteOf(url) {
    var m = /^https?:\/\/(?:www\.)?([^\/?#]+)/i.exec(url || '');
    return m ? m[1] : '';
  }
  function srcLine(name, url, whole) {
    var site = siteOf(url);
    if (!name && !site) return '';
    return '<p class="news-src">' + (whole ? 'Source: ' : '') + esc(name || site) + (name && site ? ' \u00b7 ' + esc(site) : '') + '</p>' +
      (whole && site ? '<p class="news-url">' + esc(String(url).replace(/^https?:\/\//i, '')) + '</p>' : '');
  }

  function openPress(ed, isEarlier) {
    ed = ed || press;
    if (!ed) return;
    if (!isEarlier) { ticket.classList.add('read'); call('onPressOpen'); }
    var paras = '';
    for (var i = 0; i < ed.body.length; i++) paras += '<p>' + esc(ed.body[i]) + '</p>';
    var html = backBtn(isEarlier ? 'pressBack' : 'back') + '<section class="paper-news">' +
      '<header class="mast"><div class="mast-rule"></div><h1>Pollyanna Press</h1>' +
      '<div class="edition-line"><span>' + esc(ed.edition || 'Millerton edition') + '</span><span>' + esc(ed.date) + '</span>' +
      (ed.sample ? '<span class="sample">Sample edition</span>' : '') + '</div><div class="mast-rule"></div></header>' +
      '<div class="news-body"><article><h2>' + esc(ed.headline) + '</h2><div class="cols">' + paras + '</div>' +
      (ed.short ? '<p class="short-take">' + esc(ed.short) + '</p>' : '') +
      srcLine(ed.source, ed.url, true) + '</article>' + pressAside(ed) + '</div>' +
      '<footer class="news-actions">' +
      (ed.loadAudio || ed.audio || ed.loadAudioFull || ed.audioFull ? '<button type="button" class="btn ink" data-act="pressListen"><span>Listen</span></button>' : '') +
      (ed.short ? '<button type="button" class="btn ink" data-act="pressShort"><span>Short version</span></button>' : '') +
      '<span class="zoom"><button type="button" class="btn ink" data-act="zoomOut" aria-label="Smaller text" disabled><span>\u2212</span></button>' +
      '<span class="zoom-word">Text size</span>' +
      '<button type="button" class="btn ink" data-act="zoomIn" aria-label="Bigger text"><span>+</span></button></span>' +
      (isEarlier ? '' : '<button type="button" class="btn ink-outline" data-act="editions"><span>Earlier editions</span></button>') +
      '</footer></section>';
    showPanel(html, 'center');
    fitPaper();
    panels.setAttribute('data-press', JSON.stringify({ i: isEarlier ? editions.indexOf(ed) : -1 }));
  }

  function openEditions() {
    var rows = '';
    for (var i = 0; i < editions.length; i++) {
      rows += '<button type="button" class="letter-row" data-act="openEdition" data-i="' + i + '"><span class="lr-from">' + esc(editions[i].headline) + '</span>' +
        '<span class="lr-date">' + esc(editions[i].date) + '</span></button>';
    }
    showPanel(backBtn('pressHome') + '<section class="letters"><h2>Earlier editions</h2><div class="gp-rule ink"><span></span>' + I.star(22, '#9a7a3a') + '<span></span></div>' +
      '<div class="letter-list">' + (rows || '<p class="empty">The first edition is today\u2019s.</p>') + '</div></section>', 'center');
  }

  // Listen: the lead story, recorded each morning in a natural voice. It reads what is on
  // her screen: the whole story, or the short version after Short version. An edition
  // with only one of the two recordings plays the one it has.
  var listen = null;
  function stopListen() {
    if (!listen) return;
    try { listen.audio.pause(); } catch (e) { /* gone */ }
    listen = null;
    var b = panels.querySelector('[data-act="pressListen"] span');
    if (b) b.textContent = 'Listen';
  }
  function pressListen(btn) {
    if (listen) { stopListen(); return; }
    var at = -1;
    try { at = JSON.parse(panels.getAttribute('data-press') || '{}').i; } catch (e) { /* today's */ }
    var ed = at >= 0 && editions[at] ? editions[at] : press;
    if (!ed) return;
    var paper = panels.querySelector('.paper-news'), wantShort = !!(paper && paper.classList.contains('short'));
    var brief = ed.audio || ed.loadAudio, whole = ed.audioFull || ed.loadAudioFull;
    var src = wantShort ? (brief || whole) : (whole || brief);
    if (!src) return;
    var label = btn.querySelector('span'), mine = listen = { audio: null };
    label.textContent = 'One moment\u2026';
    Promise.resolve(typeof src === 'function' ? src() : src).then(function (url) {
      if (listen !== mine) return;                       // she stopped or closed it meanwhile
      var a = mine.audio = new Audio(url);
      a.onended = stopListen;
      a.onerror = function () { stopListen(); label.textContent = 'Could not play it'; };
      label.textContent = 'Stop';
      var pr = a.play();
      if (pr && pr.catch) pr.catch(function () { if (listen === mine) { stopListen(); label.textContent = 'Could not play it'; } });
    }, function () { if (listen === mine) { listen = null; label.textContent = 'Could not play it'; } });
  }

  // Short version: the same story in a few plain sentences, in large type, in place of
  // the whole story. The button then offers the whole story back.
  function pressShort(btn) {
    var paper = panels.querySelector('.paper-news');
    if (!paper) return;
    var on = !paper.classList.contains('short');
    stopListen();                                        // the recording follows what is on screen
    paper.classList.toggle('short', on);
    btn.querySelector('span').textContent = on ? 'Whole story' : 'Short version';
    var body = paper.querySelector('.news-body'), art = paper.querySelector('.news-body article');
    if (body) body.scrollTop = 0;
    if (art) art.scrollTop = 0;
    if (!on) fitPaper();
  }

  // A long story: the type steps down a little until it fits; past that it scrolls.
  function fitPaper() {
    var art = panels.querySelector('.paper-news:not(.big) .news-body article'), cols = art && art.querySelector('.cols');
    if (!cols) return;
    cols.style.fontSize = '';
    for (var px = 29; px > 24 && art.scrollHeight > art.clientHeight + 2; ) { px -= 1; cols.style.fontSize = px + 'px'; }
  }
  // Text size: + and - step the story's type up and down. Step 0 is the newspaper page
  // (two columns, everything in view); from step 1 up it is one wide column of larger
  // type that she scrolls.
  var ZOOM = [0, 0.8, 1, 1.25, 1.55];
  function zoom(by) {
    var paper = panels.querySelector('.paper-news');
    if (!paper) return;
    var at = Math.max(0, Math.min(ZOOM.length - 1, (+paper.getAttribute('data-zoom') || 0) + by));
    paper.setAttribute('data-zoom', at);
    paper.classList.toggle('big', at > 0);
    paper.style.setProperty('--z', ZOOM[at] || 1);
    var out = paper.querySelector('[data-act="zoomOut"]'), inn = paper.querySelector('[data-act="zoomIn"]');
    if (out) out.disabled = at === 0;
    if (inn) inn.disabled = at === ZOOM.length - 1;
    var cols = paper.querySelector('.cols');
    if (cols) cols.style.fontSize = '';
    if (at === 0) fitPaper();
  }

  // ---------- taps ----------
  function onPanelClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t || !panels.contains(t)) return;
    var act = t.getAttribute('data-act'), area = panels.querySelector('.act-area');
    switch (act) {
      case 'back':
        closePanels();
        if (flow.state === 'open') linger();
        break;
      case 'video': tapVideo(); break;
      case 'play': play(openMsg, panels); break;
      case 'pause': stopPlayer(); t.innerHTML = '<span class="ic">' + I.play + '</span><span>Play</span>'; t.setAttribute('data-act', 'play'); break;
      case 'hello': sendHello(openMsg ? openMsg.id : null); break;
      case 'record': startRecording(area, 'msg'); break;
      case 'stop': stopRecording(area, t.closest('.bell-panel') ? 'bell' : 'msg'); break;
      case 'redo': recResult = null; startRecording(area, t.getAttribute('data-for')); break;
      case 'sendReply': sendReply(t.getAttribute('data-for') === 'bell' ? null : (openMsg ? openMsg.id : null)); break;
      case 'bellHello': sendHello(null); break;
      case 'bellRecord': startRecording(area, 'bell'); break;
      case 'openWaiting': closePanels(); openWaiting(); break;
      case 'openLetter': openMessage(letters[+t.getAttribute('data-i')], 'archive'); break;
      case 'lettersBack': openLetters(); break;
      case 'photo': stopVideo(false); lightbox(openMsg.photos[+t.getAttribute('data-i')]); break;
      case 'closeLight': var lb = panels.querySelector('.lightbox'); if (lb) lb.parentNode.removeChild(lb); break;
      case 'fcTab': openForecast(t.getAttribute('data-k')); break;
      case 'zoomIn': zoom(1); break;
      case 'zoomOut': zoom(-1); break;
      case 'pressShort': pressShort(t); break;
      case 'pressListen': pressListen(t); break;
      case 'editions': openEditions(); break;
      case 'openEdition': openPress(editions[+t.getAttribute('data-i')], true); break;
      case 'pressBack': openEditions(); break;
      case 'pressHome': openPress(); break;
      case 'calPrev': calStep(-1); break;
      case 'calNext': calStep(1); break;
      case 'calDay': openCalDay(+t.getAttribute('data-d')); break;
      case 'calBack': openCalendar(calView.y, calView.m); break;
      case 'calDayBack': calSpeakOff(); openCalDay(calView.d); break;
      case 'calKind': openCalForm(t.getAttribute('data-k')); break;
      case 'calName': var box = panels.querySelector('.cal-input'); if (box) { box.value = t.getAttribute('data-n'); calSay(''); } break;
      case 'calSave': calSpeakOff(); calSave(); break;
      case 'calSpeak': calSpeak(); break;
      case 'nbSpeak': nbSpeak(); break;
      case 'nbRemove': nbRemove(t); break;
      case 'calRemove': calRemove(t); break;
    }
  }

  function lightbox(url) {
    var d = document.createElement('div');
    d.className = 'lightbox';
    d.innerHTML = '<img src="' + esc(url) + '" alt=""><button type="button" class="back-btn close" data-act="closeLight" aria-label="Close">' + I.close + '</button>';
    panels.firstChild.appendChild(d);
  }

  // ---------- the forecast (a tap on the weather line) ----------
  // Porch.setForecast({ parts: [{label, weather, tempF, rain}],            the next day or so, in pieces
  //                     days:  [{name, date, weather, hi, lo, rain}] })     fourteen days, today first
  var forecast = null, fcTab = 'today';
  var WX_WORDS = { clear: 'Clear', partly: 'Some cloud', overcast: 'Cloudy', mist: 'Misty', rain: 'Rain', storm: 'Thunderstorm', snow: 'Snow' };
  function fcWet(d) { // "Snow likely", "40% chance of rain", or nothing worth saying
    if (typeof d.rain !== 'number' || d.rain < 25) return '';
    var what = d.weather === 'snow' ? 'snow' : 'rain';
    return d.rain >= 70 ? what.charAt(0).toUpperCase() + what.slice(1) + ' likely' : d.rain + '% chance of ' + what;
  }
  function fcCard(top, sub, d, temp, night) {
    return '<div class="fc-card"><div class="fc-top">' + esc(top) + '</div>' + (sub ? '<div class="fc-sub">' + esc(sub) + '</div>' : '') +
      '<div class="fc-icon">' + I.wx(d.weather, night) + '</div><div class="fc-temp">' + temp + '</div>' +
      '<div class="fc-word">' + esc(WX_WORDS[d.weather] || '') + '</div><div class="fc-wet">' + esc(fcWet(d)) + '</div></div>';
  }
  function openForecast(tab) {
    if (tab) fcTab = tab;
    var f = forecast, body = '', i, d, tabs = [['today', 'Today'], ['week', 'This week'], ['next', 'Next week']], bar = '';
    for (i = 0; i < tabs.length; i++) {
      bar += '<button type="button" class="fc-tab' + (fcTab === tabs[i][0] ? ' on' : '') + '" data-act="fcTab" data-k="' + tabs[i][0] + '">' + tabs[i][1] + '</button>';
    }
    if (!f || !f.days || !f.days.length) body = '<p class="empty">The forecast has not arrived yet. It will be here in a little while.</p>';
    else if (fcTab === 'today') {
      for (i = 0; i < f.parts.length; i++) { d = f.parts[i]; body += fcCard(d.label, '', d, d.tempF + '\u00b0', /night/i.test(d.label)); }
      body = '<div class="fc-row big">' + body + '</div>';
    } else {
      var from = fcTab === 'week' ? 0 : 7, list = f.days.slice(from, from + 7);
      for (i = 0; i < list.length; i++) {
        d = list[i];
        body += fcCard(from + i === 0 ? 'Today' : d.name, d.date, d, d.hi + '\u00b0<span> / ' + d.lo + '\u00b0</span>', false);
      }
      body = list.length ? '<div class="fc-row">' + body + '</div>' : '<p class="empty">That far ahead is not in the forecast yet.</p>';
    }
    var inner = '<h2>Millerton weather</h2><div class="fc-tabs">' + bar + '</div>' + body +
      (fcTab === 'next' ? '<p class="fc-foot">The second week is a rough guide and often changes.</p>' : '');
    var open = panels.querySelector('.forecast');
    if (open) open.innerHTML = inner;                 // changing tabs: the panel stays put
    else showPanel(backBtn() + '<section class="letters forecast">' + inner + '</section>', 'center');
  }

  // ---------- the calendar (a tap on the clock) ----------
  // A month at a time, with the holidays worked out here, and her own days: visits,
  // birthdays, appointments and anything else. A tap on a day shows it large and lets
  // her add to it or take something away. The host page keeps her days (see the top of
  // this file); with no host listening they last only as long as this page is open.
  var CAL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var CAL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var CAL_KINDS = {
    visit:       { tag: 'Visit',       button: 'A visit',        ask: 'Who is coming?',      names: true },
    birthday:    { tag: 'Birthday',    button: 'A birthday',     ask: 'Whose birthday is it?', names: true, yearly: true },
    appointment: { tag: 'Appointment', button: 'An appointment', ask: 'What is it for?' },
    other:       { tag: '',            button: 'Something else', ask: 'What is happening?' }
  };
  var CAL_ORDER = ['visit', 'birthday', 'appointment', 'other'];
  var calItems = [], calView = { y: 0, m: 0, d: 0 }, calSeq = 0, calVersion = 0, calBusy = false;

  function weekdayOf(y, m, d) { return new Date(y, m - 1, d).getDay(); }
  function daysIn(y, m) { return new Date(y, m, 0).getDate(); }
  function nthDay(y, m, weekday, n) { return 1 + ((weekday - weekdayOf(y, m, 1) + 7) % 7) + (n - 1) * 7; }   // the 3rd Monday, say
  function lastDay(y, m, weekday) { var n = daysIn(y, m); return n - ((weekdayOf(y, m, n) - weekday + 7) % 7); }
  function easter(y) {                                   // the usual reckoning for the Gregorian calendar
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, n = Math.floor((a + 11 * h + 22 * l) / 451);
    var v = h + l - 7 * n + 114;
    return { m: Math.floor(v / 31), d: (v % 31) + 1 };
  }
  // The holidays of one month, as { day: [names] }.
  function holidays(y, m) {
    var out = {}, add = function (d, name) { (out[d] = out[d] || []).push(name); };
    var e = easter(y);
    if (e.m === m) add(e.d, 'Easter');
    switch (m) {
      case 1: add(1, 'New Year\u2019s Day'); add(nthDay(y, 1, 1, 3), 'Martin Luther King Jr. Day'); break;
      case 2: add(2, 'Groundhog Day'); add(14, 'Valentine\u2019s Day'); add(nthDay(y, 2, 1, 3), 'Presidents\u2019 Day'); break;
      case 3: add(nthDay(y, 3, 0, 2), 'Clocks go forward'); add(17, 'St. Patrick\u2019s Day'); break;
      case 5: add(nthDay(y, 5, 0, 2), 'Mother\u2019s Day'); add(lastDay(y, 5, 1), 'Memorial Day'); break;
      case 6: add(14, 'Flag Day'); add(19, 'Juneteenth'); add(nthDay(y, 6, 0, 3), 'Father\u2019s Day'); break;
      case 7: add(4, 'Independence Day'); break;
      case 9: add(nthDay(y, 9, 1, 1), 'Labor Day'); add(nthDay(y, 9, 1, 1) + 6, 'Grandparents\u2019 Day'); break;
      case 10: add(nthDay(y, 10, 1, 2), 'Columbus Day'); add(31, 'Halloween'); break;
      case 11: add(nthDay(y, 11, 0, 1), 'Clocks go back'); add(nthDay(y, 11, 1, 1) + 1, 'Election Day');
               add(11, 'Veterans Day'); add(nthDay(y, 11, 4, 4), 'Thanksgiving'); break;
      case 12: add(24, 'Christmas Eve'); add(25, 'Christmas Day'); add(31, 'New Year\u2019s Eve'); break;
    }
    return out;
  }
  function calLabel(it) {
    var k = CAL_KINDS[it.kind];
    return k && k.tag ? k.tag + ' \u00b7 ' + it.title : it.title;
  }
  // Her days that fall on a date: that very day, or a yearly one come round again.
  function calOn(y, m, d) {
    var out = [];
    for (var i = 0; i < calItems.length; i++) {
      var p = String(calItems[i].date).split('-');
      if (+p[1] === m && +p[2] === d && (+p[0] === y || (calItems[i].yearly && y >= +p[0]))) out.push(calItems[i]);
    }
    return out;
  }
  // The line under the clock: what today holds, if anything.
  function calToday(c) {
    var out = (holidays(c.y, c.m)[c.d] || []).slice(), mine = calOn(c.y, c.m, c.d);
    for (var i = 0; i < mine.length; i++) out.push(calLabel(mine[i]));
    return out.length > 2 ? out.slice(0, 2).join(' \u00b7 ') + ' \u00b7 and more' : out.join(' \u00b7 ');
  }
  function setCalendar(list) {
    calItems = (list || []).slice();
    calVersion++;
    if (panels && panels.querySelector('.cal-month')) openCalendar(calView.y, calView.m);   // an open month keeps up
  }
  // Moving about inside the calendar: the panel stays put and only its contents change.
  function calShow(cls, inner, backAct) {
    var open = panels.querySelector('.calendar');
    if (!open) { showPanel(backBtn(backAct) + '<section class="letters calendar ' + cls + '">' + inner + '</section>', 'center'); return; }
    open.className = 'letters calendar ' + cls;
    open.innerHTML = inner;
    panels.querySelector('.back-btn').setAttribute('data-act', backAct);
  }
  function calDayName(y, m, d) {
    return CAL_DAYS[weekdayOf(y, m, d)] + ', ' + CAL_MONTHS[m - 1] + ' ' + d + (y === current().y ? '' : ', ' + y);
  }
  function openCalendar(y, m) {
    var c = current();
    if (!y) { y = c.y; m = c.m; }
    calView.y = y; calView.m = m;
    var n = daysIn(y, m), hol = holidays(y, m), d = 1 - weekdayOf(y, m, 1), rows = '', week = '', i, j;
    for (i = 0; i < 7; i++) week += '<span>' + CAL_DAYS[i].slice(0, 3) + '</span>';
    while (d <= n) {
      rows += '<div class="cal-row">';
      for (i = 0; i < 7; i++, d++) {
        if (d < 1 || d > n) { rows += '<span class="cal-day blank"></span>'; continue; }
        var lines = [], h = hol[d] || [], mine = calOn(y, m, d);
        for (j = 0; j < h.length; j++) lines.push('<span class="cd-h">' + esc(h[j]) + '</span>');
        for (j = 0; j < mine.length; j++) lines.push('<span class="cd-i">' + esc(calLabel(mine[j])) + '</span>');
        if (lines.length > 2) lines = [lines[0], '<span class="cd-more">and ' + (lines.length - 1) + ' more</span>'];
        rows += '<button type="button" class="cal-day' + (y === c.y && m === c.m && d === c.d ? ' today' : '') + (lines.length ? ' has' : '') +
          '" data-act="calDay" data-d="' + d + '"><span class="cd-n">' + d + '</span>' + lines.join('') + '</button>';
      }
      rows += '</div>';
    }
    calShow('cal-month', '<div class="cal-head"><button type="button" class="cal-nav" data-act="calPrev" aria-label="The month before">\u2039</button>' +
      '<h2>' + CAL_MONTHS[m - 1] + ' ' + y + '</h2>' +
      '<button type="button" class="cal-nav" data-act="calNext" aria-label="The month after">\u203a</button></div>' +
      '<div class="cal-week">' + week + '</div><div class="cal-grid">' + rows + '</div>' +
      '<p class="cal-foot">Tap a day to see it, or to add a visit, a birthday or anything else.</p>', 'back');
  }
  function calStep(by) {
    var m = calView.m + by, y = calView.y;
    if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
    openCalendar(y, m);
  }
  function openCalDay(d) {
    var y = calView.y, m = calView.m, h = holidays(y, m)[d] || [], mine = calOn(y, m, d), body = '', kinds = '', i;
    calView.d = d; calBusy = false;
    for (i = 0; i < h.length; i++) body += '<p class="cal-hol">' + esc(h[i]) + '</p>';
    for (i = 0; i < mine.length; i++) {
      body += '<div class="cal-item"><span class="ci-text">' + esc(calLabel(mine[i])) + (mine[i].yearly ? '<small>every year</small>' : '') + '</span>' +
        '<button type="button" class="btn ink-outline" data-act="calRemove" data-id="' + esc(mine[i].id) + '"><span>Remove</span></button></div>';
    }
    if (!h.length && !mine.length) body = '<p class="empty">Nothing on this day yet.</p>';
    for (i = 0; i < CAL_ORDER.length; i++) {
      kinds += '<button type="button" class="btn ink" data-act="calKind" data-k="' + CAL_ORDER[i] + '"><span>' + CAL_KINDS[CAL_ORDER[i]].button + '</span></button>';
    }
    calShow('cal-dayview', '<h2>' + esc(calDayName(y, m, d)) + '</h2><div class="cal-list">' + body + '</div>' +
      '<h3 class="cal-add-h">Add to this day</h3><div class="cal-kinds">' + kinds + '</div>', 'calBack');
  }
  function calSay(text) { var el = panels.querySelector('.cal-msg'); if (el) { el.className = 'cal-msg'; el.textContent = text; } }
  function openCalForm(kind) {
    var K = CAL_KINDS[kind] || CAL_KINDS.other, chips = '', seen = {}, i;
    if (K.names) {                                       // the family's names, one tap each, to save her typing
      for (i = 0; i < letters.length && chips.length < 2000; i++) {
        var who = letters[i].from;
        if (!who || seen[who]) continue;
        seen[who] = true;
        chips += '<button type="button" class="cal-chip" data-act="calName" data-n="' + esc(who) + '">' + esc(who) + '</button>';
      }
    }
    calBusy = false;
    calShow('cal-form', '<h2>' + K.button + '</h2><p class="cal-when">' + esc(calDayName(calView.y, calView.m, calView.d)) + '</p>' +
      '<p class="cal-ask">' + K.ask + '</p>' +
      '<div class="cal-entry"><input type="text" class="cal-input" data-k="' + esc(kind) + '" maxlength="60" autocomplete="off" autocapitalize="words" aria-label="' + esc(K.ask) + '">' +
      (typeof Porch.onCalendarSay === 'function' ? '<button type="button" class="btn gold cal-say" data-act="calSpeak"><span>' + SAY_BTN.idle[1] + '</span></button>' : '') +
      '<button type="button" class="btn ink" data-act="calSave"><span>Save</span></button></div>' +
      (chips ? '<div class="cal-chips">' + chips + '</div>' : '') +
      (K.yearly ? '<p class="cal-note">It will come round on this day every year.</p>' : '') +
      '<p class="cal-msg"></p>', 'calDayBack');
    var box = panels.querySelector('.cal-input');
    try { box.focus(); } catch (e) { /* she can tap it */ }
  }
  function calSave() {
    var box = panels.querySelector('.cal-input');
    if (!box || calBusy) return;
    var title = box.value.replace(/\s+/g, ' ').replace(/^ | $/g, ''), kind = box.getAttribute('data-k');
    if (!title) { calSay('Please type a few words first.'); try { box.focus(); } catch (e) { /* no matter */ } return; }
    var y = calView.y, m = calView.m, d = calView.d;
    var item = { date: y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d, title: title, kind: kind, yearly: !!(CAL_KINDS[kind] && CAL_KINDS[kind].yearly) };
    var done = function (saved) {
      calBusy = false;
      var here = panels.querySelector('.cal-form');      // she may have gone back meanwhile
      if (!saved) { if (here) calSay('It could not be saved just now. Please try again in a little while.'); return; }
      calItems.push(saved); calVersion++;
      if (here) { calView.y = y; calView.m = m; openCalDay(d); }
    };
    var fn = Porch.onCalendarAdd;
    if (typeof fn !== 'function') { item.id = 'here-' + (++calSeq); done(item); return; }
    calBusy = true; calSay('Saving\u2026');
    try { fn(item, done); } catch (e) { done(null); }
  }
  // Say it: instead of typing, she taps, says the words, and taps again. The recording is
  // written down for her (Porch.onCalendarSay) and put in the box to check before saving.
  // The microphone is on only between the two taps, and never longer than 20 seconds.
  var calRec = null, calSayTok = 0;
  function calSpeakOff() {
    calSayTok++;
    if (calRec) { try { calRec.cancel(); } catch (e) { /* gone */ } calRec = null; }
    if (panels && panels.querySelector('.cal-msg.hear')) calHear('idle', '');
  }
  var MIC = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';
  var SAY_BTN = { idle: ['btn gold cal-say', '<i class="say-ic">' + MIC + '</i>Say it'],
                  listen: ['btn red cal-say', '<i class="say-ic say-stop"></i>Stop'],
                  write: ['btn outline cal-say', '<i class="say-ic say-spin"></i>One moment'] };
  // What the form shows at each step, so she is never left wondering: the button, the box
  // (where the words will land) and a line underneath all change together.
  //   idle: as it was   listen: a beating microphone, moving bars and the seconds
  //   write: three dots while the words are written   then the words, with a tick
  function calHear(state, words) {
    var btn = panels.querySelector('.cal-say'), box = panels.querySelector('.cal-input'), msg = panels.querySelector('.cal-msg');
    if (!btn || !box || !msg) return;
    var B = SAY_BTN[state === 'listen' || state === 'write' ? state : 'idle'];
    btn.className = B[0]; btn.querySelector('span').innerHTML = B[1]; btn.disabled = state === 'write';
    box.className = 'cal-input' + (state === 'listen' ? ' hearing' : state === 'write' ? ' writing' : state === 'heard' ? ' heard' : '');
    box.readOnly = state === 'listen' || state === 'write';
    box.placeholder = state === 'listen' ? 'Listening\u2026' : state === 'write' ? 'Writing it down\u2026' : '';
    if (state === 'listen') {
      box.value = '';
      msg.className = 'cal-msg hear';
      msg.innerHTML = '<span class="hear-mic">' + MIC + '</span><span class="hear-bars"><i></i><i></i><i></i><i></i><i></i></span>' +
        '<span class="hear-text">I am listening <b class="hear-time">0:00</b></span><small>Say it, then tap Stop</small>';
    } else if (state === 'write') {
      msg.className = 'cal-msg hear writing';
      msg.innerHTML = '<span class="hear-text">Writing down what you said</span><span class="hear-dots"><i></i><i></i><i></i></span>';
    } else {
      msg.className = 'cal-msg' + (state === 'heard' ? ' heard' : '');
      msg.textContent = words || '';
    }
  }
  function calSpeak() {
    var btn = panels.querySelector('.cal-say'), box = panels.querySelector('.cal-input'), fn = Porch.onCalendarSay;
    if (!btn || !box || typeof fn !== 'function' || btn.disabled) return;
    if (!calRec) {                                        // first tap: listen
      stopPlayer();
      try { box.blur(); } catch (e) { /* no matter */ }
      var before = box.value;
      calHear('listen');
      box.setAttribute('data-before', before);
      calRec = MP.recorder.start(function (s) {
        var el = panels.querySelector('.hear-time'); if (el) el.textContent = fmt(s);
      }, 20);
      calRec.onAutoStop = calSpeak;
      return;
    }
    var h = calRec, tok = ++calSayTok; calRec = null;     // second tap: write it down
    function back(words) { box.value = box.getAttribute('data-before') || ''; calHear('idle', words); }
    calHear('write');
    h.stop().then(function (r) {
      if (tok !== calSayTok) return;
      if (!r || !r.blob) { back('The microphone did not hear anything. Please try again, or type it.'); return; }
      try {
        fn(r.blob, r.seconds, function (text) {
          if (tok !== calSayTok || !panels.querySelector('.cal-say')) return;
          text = String(text || '').replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, 60);
          if (!text) { back('I did not catch that. Please try again, or type it.'); return; }
          box.value = text;
          calHear('heard', '\u2713 Is that right? Tap Save, or Say it to try again.');
        });
      } catch (e) { back('That did not work just now. Please type it instead.'); }
    });
  }
  function calRemove(btn) {
    var label = btn.querySelector('span'), id = btn.getAttribute('data-id');
    if (calBusy) return;
    if (!btn.getAttribute('data-sure')) {                // asked twice, so a stray touch takes nothing away
      btn.setAttribute('data-sure', '1'); btn.className = 'btn red'; label.textContent = 'Tap again to remove';
      return;
    }
    var done = function (ok) {
      calBusy = false;
      if (!ok) { label.textContent = 'Could not remove it'; return; }
      for (var i = calItems.length - 1; i >= 0; i--) if (String(calItems[i].id) === id) calItems.splice(i, 1);
      calVersion++;
      if (panels.querySelector('.cal-dayview')) openCalDay(calView.d);
    };
    var fn = Porch.onCalendarRemove;
    if (typeof fn !== 'function') { done(true); return; }
    calBusy = true; label.textContent = 'Removing\u2026';
    try { fn(id, done); } catch (e) { done(false); }
  }

  // ---------- her notebook (the tag under the lantern) ----------
  // She taps "Say a note", talks, taps Stop, and what she said is written on a new page.
  // The pages are kept on the frame itself and nowhere else: the family cannot read them.
  // (Her voice goes out only to be written down, by Porch.onNotebookSay, and is not kept.)
  var NB_KEY = 'porch-notebook', NB_KEEP = 300, nbRec = null, nbTok = 0, nbWanted = false;
  function nbRead() {
    try { var a = JSON.parse(localStorage.getItem(NB_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function nbWrite(list) {
    try { localStorage.setItem(NB_KEY, JSON.stringify(list.slice(0, NB_KEEP))); return true; } catch (e) { return false; }
  }
  function nbWhen(ms) {
    try {
      return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(ms)).replace(' at ', ', ');
    } catch (e) { return new Date(ms).toDateString(); }
  }
  function nbOff() { nbTok++; if (nbRec) { try { nbRec.cancel(); } catch (e) { /* gone */ } nbRec = null; } }
  function nbPages() {
    var list = nbRead(), html = '';
    if (!list.length) return '<p class="empty">Nothing written yet. Tap the button and say whatever you like.</p>';
    for (var i = 0; i < list.length; i++) {
      html += '<div class="nb-page"><div class="nb-words"><small>' + esc(nbWhen(list[i].at)) + '</small>' + esc(list[i].text) + '</div>' +
        '<button type="button" class="btn ink-outline" data-act="nbRemove" data-id="' + esc(list[i].id) + '"><span>Remove</span></button></div>';
    }
    return html;
  }
  // idle | listen | write, as on the calendar: she always sees what is happening
  function nbShow(state, words) {
    var btn = panels.querySelector('.nb-say'), msg = panels.querySelector('.nb-status');
    if (!btn || !msg) return;
    btn.disabled = state === 'write';
    btn.className = 'btn nb-say ' + (state === 'listen' ? 'red' : state === 'write' ? 'outline' : 'gold');
    btn.querySelector('span').innerHTML = state === 'listen' ? '<i class="say-ic say-stop"></i>Stop' :
      state === 'write' ? '<i class="say-ic say-spin"></i>One moment' : '<i class="say-ic">' + MIC + '</i>Say a note';
    if (state === 'listen') {
      msg.className = 'nb-status cal-msg hear';
      msg.innerHTML = '<span class="hear-mic">' + MIC + '</span><span class="hear-bars"><i></i><i></i><i></i><i></i><i></i></span>' +
        '<span class="hear-text">I am listening <b class="hear-time">0:00</b></span><small>Say it, then tap Stop</small>';
    } else if (state === 'write') {
      msg.className = 'nb-status cal-msg hear writing';
      msg.innerHTML = '<span class="hear-text">Writing down what you said</span><span class="hear-dots"><i></i><i></i><i></i></span>';
    } else {
      msg.className = 'nb-status cal-msg' + (state === 'heard' ? ' heard' : '');
      msg.textContent = words || '';
    }
  }
  function openNotebook() {
    if (typeof Porch.onNotebookSay !== 'function') return;
    nbOff();
    showPanel(backBtn() + '<section class="letters notebook"><h2>My notebook</h2>' +
      '<p class="nb-note">Just for you. It stays on this frame.</p>' +
      '<div class="nb-top"><button type="button" class="btn gold nb-say" data-act="nbSpeak"><span></span></button></div>' +
      '<p class="nb-status cal-msg"></p><div class="nb-list">' + nbPages() + '</div></section>', 'center');
    nbShow('idle', '');
  }
  function nbSpeak() {
    var btn = panels.querySelector('.nb-say'), fn = Porch.onNotebookSay;
    if (!btn || btn.disabled || typeof fn !== 'function') return;
    if (!nbRec) {                                         // first tap: listen (two minutes at most)
      stopPlayer();
      nbShow('listen');
      nbRec = MP.recorder.start(function (s) { var el = panels.querySelector('.hear-time'); if (el) el.textContent = fmt(s); }, 120);
      nbRec.onAutoStop = nbSpeak;
      return;
    }
    var h = nbRec, tok = ++nbTok; nbRec = null;           // second tap: write it down
    nbShow('write');
    h.stop().then(function (r) {
      if (tok !== nbTok) return;
      if (!r || !r.blob) { nbShow('idle', 'The microphone did not hear anything. Please try again.'); return; }
      try {
        fn(r.blob, r.seconds, function (text) {
          if (tok !== nbTok || !panels.querySelector('.nb-say')) return;
          text = String(text || '').replace(/\s+/g, ' ').replace(/^ | $/g, '');
          if (!text) { nbShow('idle', 'I did not catch that. Please try again.'); return; }
          var list = nbRead();
          list.unshift({ id: 'n' + Date.now(), at: Date.now(), text: text });
          if (!nbWrite(list)) { nbShow('idle', 'The notebook is full. Remove a page and try again.'); return; }
          var box = panels.querySelector('.nb-list');
          box.innerHTML = nbPages(); box.scrollTop = 0;
          if (box.firstChild && box.firstChild.classList) box.firstChild.classList.add('new');
          nbShow('heard', '\u2713 Written down.');
        });
      } catch (e) { nbShow('idle', 'That did not work just now. Please try again.'); }
    });
  }
  function nbRemove(btn) {
    var label = btn.querySelector('span'), id = btn.getAttribute('data-id');
    if (!btn.getAttribute('data-sure')) {                // asked twice, so a stray touch takes nothing away
      btn.setAttribute('data-sure', '1'); btn.className = 'btn red'; label.textContent = 'Tap again to remove';
      return;
    }
    nbWrite(nbRead().filter(function (p) { return String(p.id) !== id; }));
    var box = panels.querySelector('.nb-list');
    if (box) box.innerHTML = nbPages();
  }
  function showNotebook() {                               // the tag appears only where notes can be written down
    nbWanted = true;
    var tag = document.getElementById('bookTag');
    if (tag) tag.style.display = '';
  }
  // ---------- start ----------
  function mount() {
    stage = document.getElementById('stage');
    holder = document.getElementById('stageHolder');
    panels = document.getElementById('panels');
    clockTime = document.getElementById('clockTime');
    clockDate = document.getElementById('clockDate');
    wxIcon = document.getElementById('wxIcon');
    wxText = document.getElementById('wxText');
    noteBar = document.getElementById('noteBar');
    ticket = document.getElementById('ticket');
    clockNote = document.createElement('div');           // what today holds, under the date
    clockNote.id = 'clockNote';
    clockTime.parentNode.appendChild(clockNote);
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }
    if (reduced) document.body.classList.add('reduced');
    S = MP.scene;
    S.init(document.getElementById('scene'), stage);
    document.getElementById('ticketArt').innerHTML = I.sunrise;
    if (!press) ticket.style.display = 'none';
    readLive();
    S.setLettersVisible(false);

    document.addEventListener('pointerdown', function () { interacted = true; }, true);
    document.addEventListener('keydown', function () { interacted = true; }, true);
    document.getElementById('dish').addEventListener('click', function () { if (!stage.classList.contains('panel-open')) S.blue.treats(); });
    if (playOnly && notes) { // the kids' porch with letters: the cardinal, the bell and the letterbox, nothing else of hers
      document.getElementById('cardinal').addEventListener('click', function () { if (!stage.classList.contains('panel-open')) openWaiting(); });
      noteBar.addEventListener('click', openWaiting);
      document.getElementById('bell').addEventListener('click', function () { setTimeout(openBell, reduced ? 0 : 450); });
      document.getElementById('letterbox').addEventListener('click', openLetters);
      panels.addEventListener('click', onPanelClick);
    }
    if (!playOnly) { // her things: the kids' play porch leaves them alone
      document.getElementById('cardinal').addEventListener('click', function () { if (!stage.classList.contains('panel-open')) openWaiting(); });
      noteBar.addEventListener('click', openWaiting);
      // A tap on Yeti: he does one of his small things. A pat (he looks round and wags),
      // or he sits up, stretches or shakes. Never the same twice running, and not the
      // ones that take him away (patrol, nap). While he is away, or minding a message,
      // a tap does nothing.
      var yetiLast = '', yetiAt = 0;
      document.getElementById('yeti').addEventListener('click', function () {
        if (stage.classList.contains('panel-open') || Date.now() - yetiAt < 2500) return;
        var moves = ['pat', 'sit', 'stretch', 'shake'].filter(function (m) { return m !== yetiLast; });
        var m = moves[Math.floor(Math.random() * moves.length)], r;
        try { r = m === 'pat' ? S.yeti.pet() : S.yeti.debug(m); } catch (e) { return; }
        if (r !== m) return;                                   // busy or away: nothing happens
        yetiLast = m; yetiAt = Date.now();
        if (m === 'pat' && MP.sound && MP.sound.pat) MP.sound.pat();
      });
      // Calling him in: while he is out on his rounds, a tap on his empty blanket, or on
      // him far off by the pond, brings him home.
      function callYeti() { if (!stage.classList.contains('panel-open') && S.yeti.away()) { try { S.yeti.debug('home'); } catch (e) { /* not now */ } } }
      var blanketEl = document.getElementById('blanket'), farEl = document.getElementById('farYeti');
      if (blanketEl) blanketEl.addEventListener('click', callYeti);
      if (farEl) farEl.addEventListener('click', callYeti);
      document.getElementById('bell').addEventListener('click', function () {
        var b = document.querySelector('#bell .bellSwing');
        if (b) { b.classList.remove('ring'); void b.getBoundingClientRect(); b.classList.add('ring'); }
        setTimeout(openBell, reduced ? 0 : 450);
      });
      document.getElementById('letterbox').addEventListener('click', openLetters);
      var bookTag = document.createElement('div');        // her notebook: a paper tag under the lantern
      bookTag.id = 'bookTag'; bookTag.className = 'hot'; bookTag.setAttribute('role', 'button'); bookTag.style.display = nbWanted ? '' : 'none';
      bookTag.innerHTML = '<span>My notebook</span><i></i>';
      document.getElementById('bell').parentNode.appendChild(bookTag);
      bookTag.addEventListener('click', function () { if (!stage.classList.contains('panel-open')) openNotebook(); });
      ticket.addEventListener('click', function () { openPress(); });
      document.getElementById('wx').addEventListener('click', function () { if (!stage.classList.contains('panel-open')) openForecast('today'); });
      clockTime.parentNode.className += ' tappable';
      clockTime.parentNode.addEventListener('click', function () { if (!stage.classList.contains('panel-open')) openCalendar(); });
      panels.addEventListener('click', onPanelClick);
      panels.addEventListener('keydown', function (e) {   // Enter on the keyboard saves, like the button
        if ((e.key === 'Enter' || e.keyCode === 13) && e.target && e.target.className === 'cal-input') { e.preventDefault(); calSave(); }
      });
    }

    window.addEventListener('resize', fit);
    try { if (window.ResizeObserver) new ResizeObserver(fit).observe(holder); } catch (e) { /* resize event is enough */ }
    document.addEventListener('visibilitychange', onVisibility);
    fit();
    loopId = true; MP.nextFrame(loop);
  }

  var Porch = window.Porch = {
    deliver: deliver,
    setLetters: setLetters,
    setConditions: setConditions,
    getConditions: function () {
      var c = current();
      c.times = A.sunTimes(c.y, c.m, c.d);
      c.sunAltitude = info.alt;
      return c;
    },
    setPress: setPress,
    setEditions: setEditions,
    setForecast: function (f) { forecast = f || null; },
    setCalendar: setCalendar,
    holidays: holidays,
    getPress: function () { return press; },
    setPressNote: function (note, signed) { if (press) { press.note = note; press.signed = signed; ticket.classList.remove('read'); } },
    estimateTempF: estimateTempF,
    treats: function () { return S.blue.treats(); },
    resetSnow: function () { S.resetSnow(); },
    reset: function () {
      closePanels(); hideBar(); clearTimeout(flow.linger);
      flow = { state: 'idle', msg: null, queue: [], linger: null };
      S.bird.clearRail(); S.bird.hide();
      S.yeti.release(); ticket.classList.remove('read');
    },
    fit: fit,
    // callbacks for the host page
    bellTo: null, onLanded: null, onOpened: null, onHello: null, onVoiceReply: null, onLettersOpen: null, onPressOpen: null,
    onCalendarAdd: null, onCalendarRemove: null, onCalendarSay: null, onNotebookSay: null, showNotebook: showNotebook
  };

  mount();
})();
