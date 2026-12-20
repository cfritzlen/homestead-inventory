/*
  sound.js - the porch's sounds. Everything is made in the browser (Web Audio), so there
  are no sound files to download and nothing to license.

  What you hear:
    - a brass bell when the bell is tapped
    - a cardinal's song when he lands with a message (MP.sound.arrive())
    - a few soft ticks when treats drop into Blue's dish (MP.sound.treats())
    - on the kids' play porch: two soft rising notes for a pat on Yeti (MP.sound.pat())
      and a small crunch when he has his biscuit (MP.sound.crunch())
    - weather behind it all: a light breeze, wind in snow, rain, thunder in a storm,
      crickets on warm clear nights
  Rules:
    - nothing plays until the page has been tapped once (browsers require that; the
      frame's own app can lift the rule)
    - quiet hours, 9 PM to 7 AM: everything is much softer
    - while a panel is open (a voice note playing, a reply being recorded, the paper)
      the background drops away so it is never recorded or talked over
    - silent while the page is hidden

  API (all optional, the file wires itself up):
    MP.sound.arrive()            the cardinal's song
    MP.sound.bell()              the bell
    MP.sound.treats()            treats dropping into the dish
    MP.sound.set({ on, volume }) remembered on this device; volume 0..1
  On screen: a small speaker button at the top of the porch opens big quieter / louder
  buttons with five dots; all the way down is off. The choice is remembered.
    MP.sound.get()
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};
  var Ctx = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, amb = null, noiseBuf = null;
  var prefs = { on: true, volume: 0.7 };
  try { var saved = JSON.parse(localStorage.getItem('porch-sound') || 'null'); if (saved) { prefs.on = saved.on !== false; if (typeof saved.volume === 'number') prefs.volume = saved.volume; } } catch (e) { /* defaults */ }

  var layers = {};          // name -> { gain, want }
  var ducked = false, quiet = false, thunderAt = 0, cricketTimer = null;

  function ready() { return !!ctx && ctx.state === 'running' && prefs.on; }

  function start() {
    if (!Ctx) return;
    try {
      if (!ctx) {
        ctx = new Ctx();
        master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
        amb = ctx.createGain(); amb.gain.value = 1; amb.connect(master);
        // two seconds of soft noise, looped, feeds wind and rain
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0), last = 0;
        for (var i = 0; i < d.length; i++) { var w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = w * 0.5 + last * 6; }
        build();
      }
      if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
      level();
    } catch (e) { ctx = null; }
  }

  function level() {
    if (!ctx) return;
    var v = prefs.on ? prefs.volume * (quiet ? 0.3 : 1) : 0;
    master.gain.setTargetAtTime(v, ctx.currentTime, 0.4);
    amb.gain.setTargetAtTime(ducked ? 0 : 1, ctx.currentTime, 0.25);
  }

  function noise() { var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(); return s; }
  function lfo(rate, depth, target) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(target); o.start();
  }

  function build() {
    // breeze and wind: band-passed noise that swells and fades by itself
    function wind(name, freq, q) {
      var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      var swell = ctx.createGain(); swell.gain.value = 0.6;
      var g = ctx.createGain(); g.gain.value = 0;
      noise().connect(f); f.connect(swell); swell.connect(g); g.connect(amb);
      lfo(0.07, 0.35, swell.gain); lfo(0.031, freq * 0.25, f.frequency);
      layers[name] = { gain: g, want: 0 };
    }
    wind('breeze', 700, 0.6);
    wind('wind', 520, 1.1);
    // rain: bright steady hiss
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7500;
    var rg = ctx.createGain(); rg.gain.value = 0;
    noise().connect(hp); hp.connect(lp); lp.connect(rg); rg.connect(amb);
    layers.rain = { gain: rg, want: 0 };
    // crickets: a gain the chirp timer feeds
    var cg = ctx.createGain(); cg.gain.value = 0; cg.connect(amb);
    layers.crickets = { gain: cg, want: 0 };
  }

  function chirp() {
    if (!ready() || layers.crickets.want <= 0) return;
    var t = ctx.currentTime + 0.02, pitch = 4100 + Math.random() * 500;
    for (var i = 0; i < 3; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain(), s = t + i * 0.055;
      o.type = 'sine'; o.frequency.value = pitch;
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.05, s + 0.012); g.gain.linearRampToValueAtTime(0, s + 0.04);
      o.connect(g); g.connect(layers.crickets.gain); o.start(s); o.stop(s + 0.05);
    }
  }

  function thunder() {
    if (!ready() || ducked) return;
    var t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.12, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    s.connect(f); f.connect(g); g.connect(amb); s.start(t); s.stop(t + 4.6);
  }

  // a struck brass bell: a few partials that die away at different speeds
  function bell() {
    start();
    if (!ready()) return;
    var t = ctx.currentTime + 0.02, f0 = 784;
    var parts = [[1, 0.22, 2.6], [2.0, 0.13, 1.9], [2.76, 0.09, 1.3], [4.07, 0.05, 0.8], [5.4, 0.03, 0.5]];
    for (var i = 0; i < parts.length; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f0 * parts[i][0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(parts[i][1], t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + parts[i][2]);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + parts[i][2] + 0.05);
    }
  }

  // a northern cardinal: three clear down-slurred whistles, then a quick run of up-slurs
  function whistle(t, from, to, len, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + len + 0.02);
  }
  function arrive() {
    start();
    if (!ready()) return;
    var t = ctx.currentTime + 0.05, i;
    for (i = 0; i < 3; i++) whistle(t + i * 0.42, 4200, 2100, 0.3, 0.12);
    t += 1.35;
    for (i = 0; i < 5; i++) whistle(t + i * 0.13, 2000, 3300, 0.09, 0.1);
  }

  // treats landing in a saucer: a few small, soft ticks, one for each (they fall 0.11 s
  // apart and take about 0.45 s to land, as in frame.css treatDrop)
  function treats() {
    start();
    if (!ready()) return;
    var t = ctx.currentTime + 0.45;
    for (var i = 0; i < 5; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain(), s = t + i * 0.11;
      o.type = 'sine';
      o.frequency.setValueAtTime(2300 + Math.random() * 900, s); o.frequency.exponentialRampToValueAtTime(1500, s + 0.05);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.035, s + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.07);
      o.connect(g); g.connect(master); o.start(s); o.stop(s + 0.09);
    }
  }

  // a pat on Yeti: two soft, rising notes
  function pat() {
    start();
    if (!ready()) return;
    var t = ctx.currentTime + 0.02, notes = [[587, 784], [784, 1047]];
    for (var i = 0; i < notes.length; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain(), s = t + i * 0.13;
      o.type = 'sine';
      o.frequency.setValueAtTime(notes[i][0], s); o.frequency.exponentialRampToValueAtTime(notes[i][1], s + 0.11);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.07, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.24);
      o.connect(g); g.connect(master); o.start(s); o.stop(s + 0.26);
    }
  }

  // Yeti's biscuit: three short, dry crunches
  function crunch() {
    start();
    if (!ready()) return;
    var t = ctx.currentTime + 0.02;
    for (var i = 0; i < 3; i++) {
      var n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = t + i * 0.19;
      n.buffer = noiseBuf;
      f.type = 'bandpass'; f.frequency.value = 1300 + i * 250; f.Q.value = 1.4;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.09, s + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.085);
      n.connect(f); f.connect(g); g.connect(master); n.start(s, Math.random() * 1.5); n.stop(s + 0.1);
    }
  }

  // weather and time of day -> how loud each background layer should be
  function conditions() {
    if (!ctx || !window.Porch || !window.Porch.getConditions) return;
    var c = window.Porch.getConditions(); if (!c) return;
    var w = c.weather, night = c.sunAltitude < -4, min = c.minutes || 0;
    quiet = min >= 21 * 60 || min < 7 * 60;
    var want = { breeze: 0.05, wind: 0, rain: 0, crickets: 0 };
    if (w === 'snow') { want.breeze = 0.03; want.wind = 0.07; }
    else if (w === 'rain') { want.rain = 0.07; want.breeze = 0.03; }
    else if (w === 'storm') { want.rain = 0.11; want.wind = 0.09; }
    else if (w === 'overcast' || w === 'mist') { want.breeze = 0.07; }
    if (night && (w === 'clear' || w === 'partly') && (c.season === 'summer' || (c.season === 'spring' && c.m >= 5) || (c.season === 'autumn' && c.m === 9))) {
      want.crickets = 1; want.breeze = 0.02;
    }
    for (var k in layers) {
      layers[k].want = want[k] || 0;
      layers[k].gain.gain.setTargetAtTime(layers[k].want, ctx.currentTime, 2.5);
    }
    if (w === 'storm' && ready()) {
      var now = Date.now();
      if (!thunderAt) thunderAt = now + 8000 + Math.random() * 20000;
      if (now >= thunderAt) { thunder(); thunderAt = now + 25000 + Math.random() * 45000; }
    } else thunderAt = 0;
    level();
  }

  function set(p) {
    p = p || {};
    if ('on' in p) prefs.on = !!p.on;
    if (typeof p.volume === 'number') prefs.volume = Math.max(0, Math.min(1, p.volume));
    try { localStorage.setItem('porch-sound', JSON.stringify(prefs)); } catch (e) { /* not remembered */ }
    if (prefs.on) start();
    level();
    if (box) paint();
  }

  // ---------- wiring ----------
  function wire() {
    start(); // works at once where sound needs no tap (the frame's own app); otherwise waits
    document.addEventListener('pointerdown', start, true);
    document.addEventListener('keydown', start, true);
    var b = document.getElementById('bell');
    if (b) b.addEventListener('click', bell);
    var stage = document.getElementById('stage');
    if (stage && window.MutationObserver) {
      new MutationObserver(function () { ducked = stage.classList.contains('panel-open'); level(); })
        .observe(stage, { attributes: true, attributeFilter: ['class'] });
    }
    document.addEventListener('visibilitychange', function () {
      if (!ctx) return;
      try { if (document.hidden) ctx.suspend(); else ctx.resume(); } catch (e) { /* ignore */ }
    });
    setInterval(conditions, 3000);
    cricketTimer = setInterval(function () { if (Math.random() < 0.8) chirp(); }, 620);
  }
  // ---------- the volume control: a small speaker on the porch, with big buttons ----------
  var STEPS = [0, 0.2, 0.4, 0.6, 0.8, 1], box = null, hideTimer = null;
  var SPK = '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 19h8l10-8v26l-10-8H8z" fill="currentColor"/>';
  function icon() { return SPK + (prefs.on && prefs.volume > 0 ? '<path d="M32 18a9 9 0 0 1 0 12M37 13a16 16 0 0 1 0 22"/>' : '<path d="M33 18l10 12M43 18L33 30"/>') + '</svg>'; }
  function stepNow() { var best = 0; for (var i = 0; i < STEPS.length; i++) if (Math.abs(STEPS[i] - prefs.volume) < Math.abs(STEPS[best] - prefs.volume)) best = i; return prefs.on ? best : 0; }
  function paint() {
    if (!box) return;
    var n = stepNow(), dots = '';
    for (var i = 1; i < STEPS.length; i++) dots += '<i class="' + (i <= n ? 'on' : '') + '"></i>';
    box.querySelector('.sndDots').innerHTML = dots;
    box.querySelector('.sndWord').textContent = n === 0 ? 'Sound is off' : 'Sound';
    document.getElementById('sndBtn').innerHTML = icon();
  }
  function nudge(by) {
    var n = Math.max(0, Math.min(STEPS.length - 1, stepNow() + by));
    if (n === 0) set({ on: false }); else set({ on: true, volume: STEPS[n] });
    paint(); if (n > 0) bell();
    stay();
  }
  function stay() { clearTimeout(hideTimer); hideTimer = setTimeout(function () { if (box) box.classList.remove('open'); }, 7000); }
  function controls() {
    var stage = document.getElementById('stage'); if (!stage || document.getElementById('sndBtn')) return;
    var css = document.createElement('style');
    css.textContent =
      '#sndBtn{position:absolute;left:912px;top:34px;width:96px;height:96px;border-radius:50%;border:0;padding:0;background:rgba(20,24,34,.28);color:#fdf6e3;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:6;transition:opacity .6s}' +
      '#sndBox{position:absolute;left:660px;top:140px;width:600px;padding:26px 28px 30px;border-radius:22px;background:#1f3a2c;border:2px solid #c9a24d;box-shadow:0 12px 40px rgba(0,0,0,.45);color:#fdf6e3;font-family:"Cormorant Garamond",Georgia,serif;text-align:center;opacity:0;pointer-events:none;transform:translateY(-8px);transition:opacity .25s,transform .25s;z-index:7}' +
      '#sndBox.open{opacity:1;pointer-events:auto;transform:none}' +
      '#sndBox .sndWord{font-size:44px;font-weight:600;margin-bottom:18px}' +
      '#sndBox .sndRow{display:flex;align-items:center;justify-content:space-between}' +
      '#sndBox button{width:120px;height:120px;border-radius:50%;border:0;background:#c9a24d;color:#1f2a22;font-size:84px;line-height:1;font-family:Georgia,serif;cursor:pointer}' +
      '#sndBox .sndDots{display:flex;gap:16px}' +
      '#sndBox .sndDots i{width:34px;height:34px;border-radius:50%;border:3px solid #c9a24d;box-sizing:border-box}' +
      '#sndBox .sndDots i.on{background:#c9a24d}' +
      '.stage.panel-open #sndBtn,.stage.panel-open #sndBox{opacity:0;pointer-events:none}';
    document.head.appendChild(css);
    var b = document.createElement('button'); b.id = 'sndBtn'; b.setAttribute('aria-label', 'Sound volume');
    box = document.createElement('div'); box.id = 'sndBox';
    box.innerHTML = '<div class="sndWord"></div><div class="sndRow"><button data-by="-1" aria-label="Quieter">&minus;</button><div class="sndDots"></div><button data-by="1" aria-label="Louder">+</button></div>';
    stage.appendChild(b); stage.appendChild(box);
    b.addEventListener('click', function (e) { e.stopPropagation(); start(); box.classList.toggle('open'); paint(); stay(); });
    box.addEventListener('click', function (e) {
      e.stopPropagation();
      var by = e.target && e.target.getAttribute && e.target.getAttribute('data-by');
      if (by) nudge(+by);
    });
    document.addEventListener('click', function () { box.classList.remove('open'); });
    paint();
  }
  function boot() { wire(); controls(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  MP.sound = { arrive: arrive, bell: bell, treats: treats, pat: pat, crunch: crunch, set: set, get: function () { return { on: prefs.on, volume: prefs.volume, running: ready() }; } };
})();
