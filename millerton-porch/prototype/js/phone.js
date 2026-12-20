/*
  phone.js — PROTOTYPE HOST, the family's phone. Not part of the frame.
  Holds: the "Send a cardinal — To Millerton" screen (who it is from, a voice note, photos,
  a few words, Send now or Arrive at sunrise), the live status of each cardinal, the hellos
  and voice notes she sends back, and the "Pollyanna Press" curate tab.
  Talks to the frame only through window.Porch: Porch.deliver(...), Porch.setPressNote(...),
  Porch.getConditions() (to know when sunrise comes), and the Porch.on... callbacks.
  The real family page will do the same through the server instead of in-page calls.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};
  var I = MP.art.icons, A = MP.astro, R = MP.recorder;
  var root, tab = 'send';
  var from = 'Ellie', photos = [], words = '', voice = null, rec = null, recSecs = 0;
  var sent = [], fromHer = [], pending = [], press = null;
  var playing = null, toastTimer = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- the engraved header (cardinal with envelope, sun face, hills) ----------
  function header() {
    var pines = '';
    var xs = [18, 46, 300, 330, 358];
    for (var i = 0; i < xs.length; i++) {
      var x = xs[i], b = 196 - (i % 2) * 6;
      pines += '<path d="M' + x + ',' + b + ' l-13,0 l13,-22 l-10,0 l10,-18 l-7,0 l7,-16 l7,16 l-7,0 l10,18 l-10,0 l13,22z" fill="none" stroke="#1f3a2b" stroke-width="1.6"/>';
    }
    return '<svg class="ph-art" viewBox="0 0 380 210" aria-hidden="true">' +
      '<g fill="none" stroke="#b3924a" stroke-width="1.2" stroke-dasharray="2 5"><path d="M120,40 C180,0 290,10 340,70"/><path d="M90,110 C150,60 260,60 330,120"/></g>' +
      '<g transform="translate(300,48) scale(0.55)">' + I.sunFace(1).replace(/<svg[^>]*>/, '').replace('</svg>', '') + '</g>' +
      '<g fill="#b3924a"><circle cx="150" cy="24" r="4"/><circle cx="214" cy="12" r="2.5"/><path d="M250,30 l2,6 6,2 -6,2 -2,6 -2,-6 -6,-2 6,-2z"/></g>' +
      '<g fill="none" stroke="#1f3a2b" stroke-width="1.6"><path d="M0,168 C60,140 120,150 170,130 C230,108 300,140 380,124"/>' +
      '<path d="M0,190 C80,170 160,180 240,162 C300,150 340,160 380,156"/><path d="M0,206 h380" stroke-dasharray="1 4"/>' +
      '<path d="M210,170 v-18 l6,-8 6,8 v18 M216,144 v-10 M240,170 v-12 h18 v12"/></g>' + pines +
      '<g class="ph-bird" transform="translate(150,96) scale(0.95)">' +
      '<path d="M-8,-40 C-14,-84 4,-124 36,-140 C30,-118 38,-98 28,-68 C22,-52 8,-42 -8,-40Z" fill="#b81d25" transform="translate(6,6) rotate(-20)"/>' +
      '<path d="M14,-22 C40,-14 70,4 94,20 L88,28 C64,18 36,6 8,-8 Z" fill="#951b21"/>' +
      '<path d="M-24,-44 C-30,-30 -24,-12 -8,-6 C8,0 26,-6 32,-18 C36,-28 30,-40 16,-46 C2,-52 -16,-52 -24,-44 Z" fill="#c8222b"/>' +
      '<path d="M-38,-58 C-38,-70 -30,-80 -18,-82 C-24,-74 -22,-68 -14,-62 C-6,-56 -6,-46 -14,-40 C-24,-36 -36,-44 -38,-58Z" fill="#c8222b"/>' +
      '<path d="M-30,-70 C-26,-84 -16,-94 -2,-98 C-8,-88 -8,-78 -2,-66 L-14,-62Z" fill="#c8222b"/>' +
      '<path d="M-46,-56 C-42,-64 -34,-64 -29,-59 C-27,-52 -30,-44 -36,-40 C-40,-44 -44,-50 -46,-56Z" fill="#1d0f10"/>' +
      '<path d="M-38,-62 L-55,-54 L-38,-46Z" fill="#e4632c"/>' +
      '<g transform="translate(-62,-44) rotate(-14) scale(0.8)"><rect x="-22" y="-14" width="44" height="28" rx="2" fill="#f5ecd6" stroke="#8a744a" stroke-width="1.5"/><path d="M-22,-14 L0,4 L22,-14" stroke="#8a744a" stroke-width="1.5" fill="none"/><circle cx="0" cy="3" r="5" fill="#9b1c22"/></g>' +
      '</g></svg>';
  }

  function waveSpans(n, seed) {
    var r = MP.art.rng(seed || 3), s = '';
    for (var i = 0; i < n; i++) {
      var h = 0.2 + Math.sin(Math.PI * (i + 0.5) / n) * (0.3 + r() * 0.7);
      s += '<span class="bar" style="height:' + Math.round(h * 100) + '%"><i></i></span>';
    }
    return s;
  }

  // ---------- render ----------
  var scrollToStatus = false;
  function render() {
    stopPlaying();
    var oldBody = root.querySelector('.ph-body'), keep = oldBody ? oldBody.scrollTop : 0;
    var html = '<div class="ph-notch"></div><div class="ph-tabs" role="tablist">' +
      '<button type="button" role="tab" data-tab="send" class="' + (tab === 'send' ? 'on' : '') + '">Send a cardinal</button>' +
      '<button type="button" role="tab" data-tab="press" class="' + (tab === 'press' ? 'on' : '') + '">Pollyanna Press</button></div>' +
      '<div class="ph-body">' + (tab === 'send' ? sendView() : pressView()) + '</div><div class="ph-toast" id="phToast"></div>';
    root.innerHTML = html;
    var body = root.querySelector('.ph-body'), st = root.querySelector('.ph-status-sec');
    if (scrollToStatus && st) { body.scrollTop = st.offsetTop - 10; scrollToStatus = false; }
    else body.scrollTop = keep;
    if (tab === 'send') {
      var ta = root.querySelector('#phWords');
      if (ta) ta.addEventListener('input', function () { words = ta.value; refreshSendButtons(); });
      var fi = root.querySelector('#phFiles');
      if (fi) fi.addEventListener('change', onFiles);
    } else {
      var note = root.querySelector('#phNote');
      if (note) note.addEventListener('input', function () { press.note = note.value; });
    }
  }

  function sendView() {
    var c = window.Porch.getConditions();
    var chips = ['Ellie', 'Sam', 'Mom'].map(function (n) {
      return '<button type="button" class="chip ' + (n === from ? 'on' : '') + '" data-act="from" data-name="' + n + '" aria-pressed="' + (n === from) + '">' + n + '</button>';
    }).join('');
    var v;
    if (rec) {
      v = '<div class="ph-rec"><span class="rec-dot"></span><span>Recording</span><span class="ph-rec-time" id="phRecTime">' + R.fmt(recSecs) + '</span>' +
        '<button type="button" class="ph-btn red small" data-act="stopRec">Stop</button></div>';
    } else if (voice) {
      v = '<div class="ph-voice"><button type="button" class="ph-play" data-act="preview" aria-label="Play your voice note">' + I.play + '</button>' +
        '<span class="wave" id="phWave">' + waveSpans(30, 5) + '</span><span class="ph-vtime">' + R.fmt(voice.seconds) + '</span></div>' +
        '<div class="ph-row"><button type="button" class="ph-link" data-act="record">' + I.again + '<span>Record again</span></button>' +
        '<button type="button" class="ph-link" data-act="removeVoice">Remove</button></div>';
    } else {
      v = '<button type="button" class="ph-btn outline" data-act="record"><span class="ic">' + I.mic + '</span><span>Record a voice note</span></button>';
    }
    var thumbs = photos.map(function (p, i) {
      return '<div class="ph-thumb"><img src="' + esc(p) + '" alt=""><button type="button" class="ph-x" data-act="removePhoto" data-i="' + i + '" aria-label="Remove picture">' + I.close + '</button></div>';
    }).join('');
    var sr = A.fmtTime(c.times.sunrise);
    var srWhen = c.minutes < c.times.sunrise ? 'today at ' + sr : 'tomorrow, about ' + sr;
    return '<div class="ph-head">' + header() + '<h1>Send a cardinal</h1><div class="ph-to"><span></span>To Millerton<span></span></div></div>' +
      '<div class="ph-sec"><div class="ph-label">Who is it from?</div><div class="chips">' + chips + '</div></div>' +
      '<div class="ph-sec"><div class="ph-label">A voice note</div>' + v + '</div>' +
      '<div class="ph-sec"><div class="ph-label">Pictures <span class="ph-hint">up to 3</span></div>' +
      (thumbs ? '<div class="ph-thumbs">' + thumbs + '</div>' : '') +
      (photos.length < 3 ? '<div class="ph-row wrap"><label class="ph-btn outline file"><input type="file" id="phFiles" accept="image/*" multiple><span class="ic">' + cameraIcon() + '</span><span>Add pictures</span></label>' +
        '<button type="button" class="ph-link" data-act="samples">Use sample pictures</button></div>' : '') + '</div>' +
      '<div class="ph-sec"><div class="ph-label">A few words</div><textarea id="phWords" maxlength="280" rows="3" placeholder="Write a few words for her">' + esc(words) + '</textarea></div>' +
      '<div class="ph-sec ph-send"><button type="button" class="ph-btn red" id="phSendNow" data-act="sendNow">' + sendIcon() + '<span>Send now</span></button>' +
      '<button type="button" class="ph-btn outline" id="phSendSunrise" data-act="sendSunrise"><span>Arrive at sunrise</span></button>' +
      '<div class="ph-hint center" id="phSendHint">Sunrise in Millerton is ' + esc(srWhen) + '.</div></div>' +
      statusView() + herView() +
      '<div class="ph-foot">' + I.star(14, '#b3924a') + '<span>Mockup with sample names and pictures</span>' + I.star(14, '#b3924a') + '</div>';
  }

  function cameraIcon() {
    return '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 13 h7 l3 -4 h8 l3 4 h7 v19 h-28z" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/><circle cx="20" cy="22" r="6" fill="none" stroke="currentColor" stroke-width="2.8"/></svg>';
  }
  function sendIcon() {
    return '<span class="ic"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 19 L35 6 L26 35 L19 23 Z M19 23 L35 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg></span>';
  }

  var STEPS = ['On its way', 'Landed on the porch', 'Opened'];
  function statusView() {
    if (!sent.length) return '';
    var rows = sent.map(function (s) {
      var steps = '';
      if (s.waiting) steps = '<div class="ph-st-line">Waiting for sunrise, about ' + esc(s.waiting) + '</div>';
      else {
        for (var i = 0; i < STEPS.length; i++) steps += '<span class="dot ' + (s.step > i ? 'on' : '') + '"></span>';
        steps = '<div class="ph-steps">' + steps + '</div><div class="ph-st-line">' + esc(s.reply || STEPS[Math.max(0, s.step - 1)]) + '</div>';
      }
      var back = s.reply ? '<div class="ph-return">' + I.bird('#b81d25') + '</div>' : '';
      var play = s.replyVoice ? '<button type="button" class="ph-link" data-act="playHer" data-k="' + s.id + '">' + I.play + '<span>Play her reply, ' + R.fmt(s.replyVoice.seconds) + '</span></button>' : '';
      return '<div class="ph-st">' + back + '<div class="ph-st-what">' + esc(s.what) + ' <span>from ' + esc(s.from) + '</span></div>' + steps + play + '</div>';
    }).join('');
    return '<div class="ph-sec ph-status-sec"><div class="ph-label">Your cardinals</div>' + rows + '</div>';
  }

  function herView() {
    if (!fromHer.length) return '';
    var rows = fromHer.map(function (h) {
      return '<div class="ph-st her"><div class="ph-return">' + I.bird('#b81d25') + '</div><div class="ph-st-what">' + esc(h.what) + '</div>' +
        (h.voice ? '<button type="button" class="ph-link" data-act="playHer" data-k="' + h.id + '">' + I.play + '<span>Play, ' + R.fmt(h.voice.seconds) + '</span></button>' : '') + '</div>';
    }).join('');
    return '<div class="ph-sec"><div class="ph-label">From Millerton</div>' + rows + '</div>';
  }

  function pressView() {
    if (!press) return '<p>No edition yet.</p>';
    return '<div class="ph-press"><div class="ph-mast">Pollyanna Press</div><div class="ph-ed">' + esc(press.date) + ' \u00b7 <span class="sample">Sample edition</span></div>' +
      '<h2>' + esc(press.headline) + '</h2><p class="ph-lede">' + esc(press.body[0]) + '</p>' +
      '<div class="ph-label">Why I chose this</div>' +
      '<textarea id="phNote" rows="4" maxlength="240">' + esc(press.note) + '</textarea>' +
      '<div class="ph-hint">Signed by ' + esc(from) + '. Change who in the Send tab.</div>' +
      '<button type="button" class="ph-btn red" data-act="publish"><span>Publish</span></button>' +
      '<div class="ph-label">Earlier editions</div>' +
      (MP.samples.editions.map(function (e) { return '<div class="ph-old"><span>' + esc(e.headline) + '</span><span class="ph-hint">' + esc(e.date) + '</span></div>'; }).join('')) +
      '</div>';
  }

  function refreshSendButtons() {
    var ok = !!(voice || photos.length || words.trim());
    var a = root.querySelector('#phSendNow'), b = root.querySelector('#phSendSunrise'), h = root.querySelector('#phSendHint');
    if (a) a.disabled = !ok || !!rec;
    if (b) b.disabled = !ok || !!rec;
    if (h && !ok) h.textContent = 'Add a voice note, a picture or a few words.';
  }

  function toast(text) {
    var t = root.querySelector('#phToast');
    if (!t) return;
    t.textContent = text; t.className = 'ph-toast show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'ph-toast'; }, 2600);
  }

  // ---------- actions ----------
  function onFiles(e) {
    var files = e.target.files || [];
    for (var i = 0; i < files.length && photos.length < 3; i++) {
      try { photos.push(URL.createObjectURL(files[i])); } catch (err) { /* skip */ }
    }
    render(); refreshSendButtons();
  }

  function startRec() {
    stopPlaying();
    recSecs = 0; voice = null;
    rec = R.start(function (s) { recSecs = s; var el = root.querySelector('#phRecTime'); if (el) el.textContent = R.fmt(s); });
    rec.onAutoStop = stopRec;
    render(); refreshSendButtons();
  }
  function stopRec() {
    if (!rec) return;
    var h = rec; rec = null;
    h.stop().then(function (r) { voice = r; render(); refreshSendButtons(); });
  }

  function stopPlaying() {
    if (!playing) return;
    clearInterval(playing.timer);
    if (playing.audio) { try { playing.audio.pause(); } catch (e) { /* ignore */ } }
    playing = null;
  }
  function playVoice(v, waveEl) {
    stopPlaying();
    var audio = null, t0 = Date.now();
    if (v.url) { try { audio = new Audio(v.url); var p = audio.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { audio = null; } }
    if (waveEl) waveEl.classList.add('playing');
    playing = { audio: audio, timer: setInterval(function () {
      if ((Date.now() - t0) / 1000 >= v.seconds || (audio && audio.ended)) { stopPlaying(); if (waveEl) waveEl.classList.remove('playing'); }
    }, 200) };
  }

  function compose() {
    return {
      id: 'c' + Date.now(),
      from: from, body: words.trim(), photos: photos.slice(),
      voice: voice ? voice.url : null, seconds: voice ? voice.seconds : 0
    };
  }
  function describe(m) {
    if (m.video) return 'A video';
    if (m.photos.length) return m.photos.length === 1 ? 'A postcard' : 'A postcard with ' + m.photos.length + ' pictures';
    if (m.voice || m.seconds) return 'A voice note';
    return 'A letter';
  }

  function send(msg, atSunrise) {
    var c = window.Porch.getConditions();
    var row = { id: msg.id, from: msg.from, what: describe(msg), step: 1, reply: null, waiting: null };
    if (atSunrise) {
      row.waiting = A.fmtTime(c.times.sunrise);
      pending.push({ msg: msg, armedDay: c.y + '-' + c.m + '-' + c.d, lastMin: c.minutes });
    } else {
      window.Porch.deliver(msg);
    }
    sent.unshift(row);
    scrollToStatus = true;
    tab = 'send';
  }

  function sendFromComposer(atSunrise) {
    if (!(voice || photos.length || words.trim()) || rec) return;
    send(compose(), atSunrise);
    photos = []; words = ''; voice = null;
    render();
    toast(atSunrise ? 'It will arrive at sunrise.' : 'The cardinal is on its way.');
  }

  function sendSample(kind) {
    var msg = { id: 's' + Date.now(), from: 'Ellie', body: '', photos: [], voice: null, seconds: 0 };
    if (kind === 'video' || kind === 'videoTall') {
      // One of the two tiny sample clips kept with the frame's files (porch/sample): a wide
      // one and an upright one. It is fetched whole first, as a real video is; opened
      // straight from a folder (no web server) the plain file is used instead.
      var file = '../../porch/sample/pretend-video' + (kind === 'videoTall' ? '-tall' : '') + '.webm';
      msg.from = kind === 'videoTall' ? 'Sam' : 'Ellie';
      msg.body = kind === 'videoTall' ? 'Look how tall the snowman got!' : 'We went sledding. Watch this!';
      msg.videoSeconds = 5;
      var go = function (url) { msg.video = url; send(msg, false); render(); };
      fetch(file).then(function (r) { if (!r.ok) throw new Error('missing'); return r.blob(); })
        .then(function (b) { go(URL.createObjectURL(b)); }, function () { go(file); });
      return;
    }
    if (kind === 'voice') { msg.seconds = 24; msg.body = 'I learned a new song for you.'; }
    else if (kind === 'postcard') { msg.photos = [MP.samples.pictures[0].url, MP.samples.pictures[1].url]; msg.seconds = 19; msg.body = 'Yeti helped with the snowman.'; msg.from = 'Ellie'; }
    else { msg.from = 'Sam'; msg.body = 'I finished the book you gave me. I read the last chapter twice because I did not want it to end.'; }
    send(msg, false);
    render();
  }

  // Scheduled cardinals leave when the clock reaches sunrise
  function watchSunrise() {
    if (!pending.length) return;
    var c = window.Porch.getConditions(), key = c.y + '-' + c.m + '-' + c.d, sr = c.times.sunrise;
    for (var i = pending.length - 1; i >= 0; i--) {
      var p = pending[i];
      // same day: the clock moved across sunrise. A new day: it is already past sunrise.
      var go = key === p.armedDay ? (p.lastMin < sr && c.minutes >= sr) : (c.minutes >= sr);
      p.armedDay = key; p.lastMin = c.minutes;
      if (go) {
        pending.splice(i, 1);
        var row = find(p.msg.id);
        if (row) row.waiting = null;
        window.Porch.deliver(p.msg);
        render();
      }
    }
  }

  function find(id) { for (var i = 0; i < sent.length; i++) if (sent[i].id === id) return sent[i]; return null; }

  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act],[data-tab]') : null;
    if (!t || !root.contains(t)) return;
    if (t.hasAttribute('data-tab')) { tab = t.getAttribute('data-tab'); render(); refreshSendButtons(); return; }
    var act = t.getAttribute('data-act');
    if (act === 'from') { from = t.getAttribute('data-name'); render(); refreshSendButtons(); }
    else if (act === 'record') startRec();
    else if (act === 'stopRec') stopRec();
    else if (act === 'removeVoice') { voice = null; render(); refreshSendButtons(); }
    else if (act === 'preview') playVoice(voice, root.querySelector('#phWave'));
    else if (act === 'samples') { photos = MP.samples.pictures.map(function (p) { return p.url; }); render(); refreshSendButtons(); }
    else if (act === 'removePhoto') { photos.splice(+t.getAttribute('data-i'), 1); render(); refreshSendButtons(); }
    else if (act === 'sendNow') sendFromComposer(false);
    else if (act === 'sendSunrise') sendFromComposer(true);
    else if (act === 'publish') {
      window.Porch.setPressNote(press.note, from);
      toast('Published. Her paper now carries your note.');
    } else if (act === 'playHer') {
      var k = t.getAttribute('data-k'), v = null;
      fromHer.forEach(function (h) { if (h.id === k) v = h.voice; });
      sent.forEach(function (s) { if (s.id === k) v = s.replyVoice; });
      if (v) playVoice(v, null);
    }
  }

  // ---------- frame callbacks drive the status line ----------
  function hook() {
    var P = window.Porch;
    function step(id, n) { var r = find(id); if (r) { r.step = Math.max(r.step, n); if (tab === 'send') render(); refreshSendButtons(); } }
    P.onLanded = function (id) { step(id, 2); };
    P.onOpened = function (id) { step(id, 3); };
    P.onHello = function (id) {
      var r = id ? find(id) : null;
      if (r) { r.step = 3; r.reply = 'She sent a hello back'; }
      else fromHer.unshift({ id: 'h' + Date.now(), what: 'A hello from Millerton', voice: null });
      if (tab === 'send') render(); refreshSendButtons();
    };
    P.onVoiceReply = function (id, blob, seconds) {
      var url = null;
      try { if (blob) url = URL.createObjectURL(blob); } catch (e) { url = null; }
      var v = { url: url, seconds: seconds || 0 };
      var r = id ? find(id) : null;
      if (r) { r.step = 3; r.reply = 'She recorded a reply'; r.replyVoice = v; }
      else fromHer.unshift({ id: 'h' + Date.now(), what: 'A voice note from Millerton', voice: v });
      if (tab === 'send') render(); refreshSendButtons();
    };
  }

  function mount() {
    root = document.getElementById('phoneScreen');
    var c = window.Porch.getConditions();
    press = MP.samples.press(A.fmtDate(c.y, c.m, c.d));
    window.Porch.setPress(press);
    window.Porch.setEditions(MP.samples.editions);
    window.Porch.setLetters(MP.samples.letters());
    root.addEventListener('click', onClick);
    hook();
    render(); refreshSendButtons();
    setInterval(watchSunrise, 300);
  }

  MP.phone = { mount: mount, sendSample: sendSample, refresh: function () { render(); refreshSendButtons(); },
    reset: function () { sent = []; fromHer = []; pending = []; photos = []; words = ''; voice = null; render(); refreshSendButtons(); } };
})();
