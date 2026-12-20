/*
  scene.js — FRAME. Makes the scene follow time, season and weather, and moves Yeti and
  the cardinal.
  Holds:
    MP.scene.init(svg, stage)       builds the scene (via MP.art), preloads the paintings
    MP.scene.update(cond, dtSec)    sky colours, sun, moon, stars, day/night cross-fade of
                                    the paintings, the season's view, the evening wash,
                                    lantern, mist, clouds, particles
    MP.scene.yeti                   Yeti's states: asleep, resting, alert, watching, farewell
    MP.scene.bird                   the cardinal: flyIn, flyOut, envelope on the rail
  Depends on MP.astro, MP.art and MP.fx (weather-fx.js). Only transform and opacity are
  animated; colours change only when the light really changes.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};
  var A, G, $ = {}, stage, art, lastKey = '', reduced = false;

  // ---------- colour helpers ----------
  function hex(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
  function toHex(a) {
    var s = '#';
    for (var i = 0; i < 3; i++) { var v = Math.max(0, Math.min(255, Math.round(a[i]))); s += (v < 16 ? '0' : '') + v.toString(16); }
    return s;
  }
  function mix(c1, c2, t) { var a = hex(c1), b = hex(c2); return toHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function grey(c, amount, dark) {
    var a = hex(c), l = (a[0] * 0.3 + a[1] * 0.55 + a[2] * 0.15) * dark;
    return mix(c, toHex([l * 0.97, l, l * 1.04]), amount);
  }

  // Sky colours by sun altitude: [alt, top, upper, lower, horizon]
  var MORNING = [
    [-90, '#070d1d', '#0b1430', '#111c3c', '#172347'],
    [-14, '#0a1328', '#131f48', '#1c2954', '#25325e'],
    [-8, '#16214a', '#2c386c', '#4a4a7c', '#6d5c88'],
    [-3, '#2b3970', '#5c5a92', '#b0728c', '#e89a86'],
    [0, '#3c5190', '#8879a6', '#e7957c', '#f8bd7c'],
    [4, '#4969a8', '#9a9bbd', '#f0b88c', '#fbd39a'],
    [10, '#4b7ebf', '#88aed6', '#d6d9d2', '#f1e3c2'],
    [25, '#3b78c4', '#7aaee0', '#b9d6ec', '#dceaf0'],
    [90, '#2d6cbf', '#6aa3dd', '#a9cdea', '#d0e4ef']
  ];
  var EVENING = [
    [-90, '#070d1d', '#0b1430', '#111c3c', '#172347'],
    [-14, '#0a1328', '#131f48', '#1c2954', '#25325e'],
    [-8, '#1a2150', '#363a72', '#5a4a7a', '#7a5070'],
    [-3, '#2d3770', '#6a5a8c', '#c9707a', '#f09060'],
    [0, '#3d4f8e', '#9a7a9c', '#f08a60', '#f8b060'],
    [4, '#4d62a0', '#b096a8', '#f6a86c', '#fbc27a'],
    [10, '#5a7cb6', '#a2aac4', '#efcf9e', '#f8d590'],
    [18, '#4479c0', '#88b0da', '#cfdbe2', '#eee4c8'],
    [25, '#3b78c4', '#7aaee0', '#b9d6ec', '#dceaf0'],
    [90, '#2d6cbf', '#6aa3dd', '#a9cdea', '#d0e4ef']
  ];
  // A light colour wash over the paintings at dawn and dusk: [alt, colour, opacity].
  // The dark itself comes from the night paintings, so the wash is gone by full night.
  var WASH_AM = [[-90, '#1a2050', 0], [-9, '#2a2a5c', 0], [-5, '#6a3a6a', 0.1], [-1, '#c8643a', 0.14], [3, '#e09040', 0.12], [8, '#f0c070', 0.06], [16, '#ffffff', 0]];
  var WASH_PM = [[-90, '#1a2050', 0], [-9, '#3a2a5a', 0], [-5, '#8a3a50', 0.12], [-1, '#d0602a', 0.18], [3, '#e88a30', 0.16], [8, '#f0a040', 0.1], [14, '#f0b060', 0.04], [22, '#ffffff', 0]];

  function sample(keys, alt, n) {
    for (var i = 1; i < keys.length; i++) {
      if (alt <= keys[i][0]) {
        var a = keys[i - 1], b = keys[i], t = (alt - a[0]) / (b[0] - a[0]), out = [];
        for (var k = 1; k <= n; k++) out.push(typeof a[k] === 'number' ? a[k] + (b[k] - a[k]) * t : mix(a[k], b[k], t));
        return out;
      }
    }
    return keys[keys.length - 1].slice(1);
  }

  // How much each weather greys the sky
  var GREY = { clear: 0, partly: 0.12, mist: 0.45, overcast: 0.62, rain: 0.72, storm: 0.84, snow: 0.58 };
  var DARK = { clear: 1, partly: 1, mist: 0.98, overcast: 0.9, rain: 0.8, storm: 0.66, snow: 0.94 };

  // Sun and moon on screen. Altitude 0 sits on the far ridge (about y 330); the hill on
  // the left is higher, so low sun there rises from behind it.
  function sunScreen(alt, az) {
    var x = 960 + (az - 180) * (960 / 95);
    var s = Math.sin(Math.max(alt, -10) * Math.PI / 180);
    var y = s >= 0 ? 330 - 300 * Math.pow(s, 0.75) : 330 - s * 600;
    // keep the sun and moon out from behind the clock, the weather line and the bell
    return [x, Math.max(y, skyFloor(x))];
  }
  function ramp(x, a, b) { return Math.max(0, Math.min(1, (x - a) / (b - a))); }
  function skyFloor(x) {
    var clock = ramp(x, 200, 320) * (1 - ramp(x, 820, 940));
    var wx = ramp(x, 1080, 1200) * (1 - ramp(x, 1600, 1640));
    var bell = ramp(x, 1590, 1650);           // the bell hangs here: keep them below it
    return 60 + Math.max(clock * 250, wx * 150, bell * 300);
  }

  function moonPath(p, r) {
    var k = Math.cos(2 * Math.PI * p), rx = Math.abs(k) * r, waxing = p < 0.5;
    var sweep = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
    return 'M0,' + (-r) + ' A' + r + ',' + r + ' 0 0 ' + (waxing ? 1 : 0) + ' 0,' + r +
      ' A' + rx.toFixed(1) + ',' + r + ' 0 0 ' + sweep + ' 0,' + (-r) + ' Z';
  }

  // ---------- loading the paintings ----------
  function loaded(root) {
    var imgs = root.querySelectorAll ? root.querySelectorAll('img') : [root], list = [];
    for (var i = 0; i < imgs.length; i++) {
      list.push(new Promise(function (res) {
        var im = imgs[i];
        function done() { if (im.decode) im.decode().then(res, res); else res(); }
        if (im.complete && im.naturalWidth) done();
        else { im.addEventListener('load', done); im.addEventListener('error', res); }
      }));
    }
    return Promise.all(list);
  }

  // ---------- the season's view ----------
  // winter -> winter; spring -> thaw in March, otherwise spring; summer -> summer;
  // autumn -> autumn in September and October, late fall in November.
  // A season set without a matching month (the simulator) gets the plain view.
  function viewFor(season, m) {
    if (season === 'spring') return m === 3 ? 'thaw' : 'spring';
    if (season === 'autumn') return m === 11 ? 'late-fall' : 'autumn';
    return MP.art.VIEWS[season] ? season : 'winter';
  }
  var views = {}, viewNow = null, viewWant = null;
  function setView(key) {
    if (key === viewWant) return null;
    viewWant = key;
    var el = views[key];
    if (!el) { el = views[key] = MP.art.viewEl(key); $.views.appendChild(el); }
    return loaded(el).then(function () {
      if (viewWant !== key) return;
      // lift the new view to the top and fade it in over the old one, then let the old go
      $.views.appendChild(el);
      if (!viewNow || reduced) el.classList.add('instant'); // the first view is simply there
      void el.offsetWidth;
      el.classList.add('on');
      viewNow = key;
      setTimeout(function () {
        if (viewNow !== key) return;
        for (var k in views) {
          if (k !== key && views[k]) { views[k].parentNode.removeChild(views[k]); views[k] = null; }
        }
      }, reduced ? 0 : 2600);
    });
  }

  // Only the snowy porch is painted so far. When porch-day arrives, plug it in here:
  // var PORCH = season === 'winter' ? 'porch-snow' : 'porch-day';
  var PORCH = 'porch-snow';

  var flashTimer = 0, ready = false;

  function init(svg, stageEl) {
    A = MP.astro; G = MP.art.GEO; stage = stageEl;
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }
    art = MP.art.buildScene(svg);
    // hidden until the first paintings are in, so nothing pops in
    svg.classList.add('loading'); art.classList.add('loading');
    var ids = ['sk0', 'sk1', 'sk2', 'sk3', 'stars', 'constellation', 'moonG', 'moonLit', 'sunG', 'sunDisc', 'clouds', 'overcast'];
    for (var i = 0; i < ids.length; i++) $[ids[i]] = svg.getElementById ? svg.getElementById(ids[i]) : document.getElementById(ids[i]);
    ids = ['views', 'mist', 'porchArt', 'lanternLit', 'wash', 'lampGlowG', 'yeti', 'yPose', 'yBreath', 'cardinal', 'cBird', 'cCarry', 'railEnvelope', 'mailLetters'];
    for (i = 0; i < ids.length; i++) $[ids[i]] = document.getElementById(ids[i]);
    $.svg = svg;
    $.flash = document.getElementById('flash');
    MP.fx.init(document.getElementById('fx'), reduced);
    yeti.start();
  }

  function attr(el, name, val) { if (el && el.getAttribute(name) !== String(val)) el.setAttribute(name, val); }
  function css(el, name, val) { if (el && el.style[name] !== String(val)) el.style[name] = val; }

  // first update: load the current view and the pieces, then show the scene
  function firstPaint(key) {
    var p = setView(key) || Promise.resolve();
    var all = Promise.all([p, loaded(art)]);
    var timeout = new Promise(function (res) { setTimeout(res, 6000); });
    Promise.race([all, timeout]).then(function () {
      $.svg.classList.remove('loading'); art.classList.remove('loading');
    });
  }

  // cond: { y, m, d, minutes, season, weather, tempF }
  function update(cond, dt) {
    var sun = A.sunPosition(cond.y, cond.m, cond.d, cond.minutes);
    var times = A.sunTimes(cond.y, cond.m, cond.d);
    var morning = cond.minutes < times.noon;
    var w = cond.weather, g = GREY[w] || 0, dk = DARK[w] || 1;
    var alt = sun.alt;
    var night = clamp((-alt - 4) / 8, 0, 1); // 0 day .. 1 full night (sky)
    var day = clamp((alt + 6) / 14, 0, 1);

    // the paintings for this season
    var vk = viewFor(cond.season, cond.m);
    if (!ready) { ready = true; firstPaint(vk); } else setView(vk);

    // stage classes for CSS (season, weather, lamp, dark)
    var cls = 's-' + cond.season + ' w-' + w + (alt < 3 ? ' lamp-on' : '') + (alt < -3 ? ' dark' : '') + (night > 0.6 ? ' night' : '');
    if (stage.getAttribute('data-cls') !== cls) {
      stage.className = 'stage ' + cls + (stage.className.indexOf('frame-only') >= 0 ? ' frame-only' : '');
      stage.setAttribute('data-cls', cls);
    }

    // colours only when the light has changed enough (quantised key)
    var key = Math.round(alt * 2) + '|' + (morning ? 1 : 0) + '|' + w + '|' + cond.season;
    if (key !== lastKey) {
      lastKey = key;
      var sk = sample(morning ? MORNING : EVENING, alt, 4);
      for (var i = 0; i < 4; i++) attr($['sk' + i], 'stop-color', grey(sk[i], g, dk));
      var cloudCol = mix(grey(sk[1], 0.6, 1), '#ffffff', 0.25 + 0.55 * day);
      if (alt > -6 && alt < 8) cloudCol = mix(cloudCol, sk[3], 0.45);
      var puffCol = grey(cloudCol, g * 0.6, dk), stops = document.querySelectorAll('#scene .puffStop');
      for (i = 0; i < stops.length; i++) attr(stops[i], 'stop-color', puffCol);
      attr($.overcast, 'fill', grey(mix(sk[1], '#9aa2aa', 0.55 * day), 0.7, dk * (0.5 + 0.5 * day)));
      attr($.sunDisc, 'fill', mix('#ff9c4a', '#fff6d8', clamp(alt / 14, 0, 1)));

      // day and night paintings: the night image fades in from golden hour (sun 4
      // degrees up) to full night (10 degrees down)
      var nImg = smooth(clamp((4 - alt) / 14, 0, 1));
      if (w === 'storm' || w === 'rain') nImg = Math.max(nImg, 0.18 * day);
      art.style.setProperty('--night', nImg.toFixed(3));
      attr(art, 'data-tod', nImg <= 0.001 ? 'day' : nImg >= 0.999 ? 'night' : 'mix');
      // the dawn and dusk wash, greyed by the weather
      var t = sample(morning ? WASH_AM : WASH_PM, alt, 2);
      var washCol = mix(t[0], '#4c5662', clamp(g * day * 1.2, 0, 1));
      var washOp = t[1] * (1 - g * 0.5) + g * 0.16 * day + (w === 'storm' ? 0.08 : 0);
      css($.wash, 'backgroundColor', washCol);
      css($.wash, 'opacity', washOp.toFixed(3));
    }

    // sun
    var sp = sunScreen(alt, sun.az);
    attr($.sunG, 'transform', 'translate(' + sp[0].toFixed(1) + ',' + sp[1].toFixed(1) + ')');
    attr($.sunG, 'opacity', (alt > -3 ? (1 - g * 0.95) : 0).toFixed(2));
    // moon, correct phase
    var moon = A.moonInfo(cond.y, cond.m, cond.d, cond.minutes);
    var mp = sunScreen(moon.alt, moon.az);
    attr($.moonG, 'transform', 'translate(' + mp[0].toFixed(1) + ',' + mp[1].toFixed(1) + ')');
    attr($.moonLit, 'd', moonPath(moon.phase, 34));
    var mOp = moon.alt > -2 && moon.illum > 0.03 ? (0.35 + 0.65 * night) * (1 - g * 0.9) : 0;
    attr($.moonG, 'opacity', mOp.toFixed(2));
    // stars and the constellation
    var clearness = 1 - Math.min(1, g * 1.4);
    attr($.stars, 'opacity', (night * clearness).toFixed(2));
    attr($.constellation, 'opacity', (night > 0.9 && w === 'clear') ? '0.85' : '0');
    // the lantern: lit from a little before sunset
    var lamp = clamp((3 - alt) / 8, 0, 1);
    css($.lampGlowG, 'opacity', lamp.toFixed(2));
    css($.lanternLit, 'opacity', lamp.toFixed(2));
    // overcast deck
    attr($.overcast, 'opacity', ({ overcast: 0.9, rain: 0.95, storm: 1, snow: 0.8, mist: 0.6 })[w] || 0);
    // mist: chosen weather, or a soft valley mist after dawn in the green seasons
    var mistOp = 0;
    if (w === 'mist') mistOp = 0.95;
    else if (w === 'rain') mistOp = 0.3;
    else if (morning && cond.season !== 'winter' && (w === 'clear' || w === 'partly')) mistOp = 0.5 * clamp(1 - Math.abs(alt - 3) / 9, 0, 1);
    css($.mist, 'opacity', mistOp.toFixed(2));

    // particles
    MP.fx.set({
      weather: w, season: cond.season, night: night, reduced: reduced,
      fireflies: cond.season === 'summer' && night > 0.5 && (w === 'clear' || w === 'partly' || w === 'mist'),
      leaves: cond.season === 'autumn' && w !== 'snow' && w !== 'storm'
    });

    // soft lightning, rare and never startling
    if (w === 'storm' && !reduced) {
      flashTimer -= dt;
      if (flashTimer <= 0) {
        flashTimer = 14 + Math.random() * 22;
        if ($.flash) {
          $.flash.style.opacity = '0.32';
          setTimeout(function () { $.flash.style.opacity = '0'; }, 140);
          setTimeout(function () { $.flash.style.opacity = '0.18'; }, 320);
          setTimeout(function () { $.flash.style.opacity = '0'; }, 460);
        }
      }
    }

    yeti.ambient(alt, w);
    return { alt: alt, night: night, morning: morning, times: times };
  }

  // The painted porch carries its own snow, so there is no snow to build up or reset.
  function resetSnow() { }

  // ---------- Yeti ----------
  // A small state machine. Each state names a pose; each pose names a painting. Until a
  // pose is painted it falls back to 'resting', and the state is shown by transforms
  // alone (css: #yeti.y-<state> #yPose, #yBreath).
  // Expected later (porch/art/<name>-day.webp / -night.webp): yeti-blink, yeti-alert,
  // yeti-watching, yeti-asleep, yeti-asleep-side, yeti-sitting, yeti-sitting-lookback,
  // yeti-standing-rail, yeti-snow, and strips yeti-getup-strip (6 frames),
  // yeti-stretch-strip (4), yeti-walk-strip (8), yeti-sit-strip (4),
  // yeti-headturn-strip (4), yeti-ears-strip (3), yeti-tail-strip (4), yeti-shake-strip (5).
  var yeti = (function () {
    var POSES = {               // pose -> painting (add entries as paintings arrive)
      resting: 'yeti-resting'
    };
    var STATE_POSE = { asleep: 'asleep', resting: 'resting', alert: 'alert', watching: 'watching', farewell: 'alert' };
    var hold = null, base = 'resting', current = '', poseNow = '', els = {};
    function showPose(pose) {
      if (!POSES[pose]) pose = 'resting';
      if (pose === poseNow) return;
      poseNow = pose;
      if (!els[pose]) {
        var d = document.createElement('div');
        d.className = 'yPoseImg';
        d.innerHTML = MP.art.pair(POSES[pose]);
        $.yBreath.appendChild(d);
        els[pose] = d;
      }
      for (var k in els) els[k].classList.toggle('on', k === pose);
    }
    function apply() {
      var s = hold || base;
      if (s === current) return;
      current = s;
      showPose(STATE_POSE[s] || 'resting');
      $.yeti.setAttribute('class', 'y-' + s);
    }
    return {
      start: function () { showPose('resting'); apply(); },
      ambient: function (alt, w) { base = alt < -6 ? 'asleep' : 'resting'; apply(); },
      hold: function (s) { hold = s; apply(); },
      release: function () { hold = null; apply(); },
      state: function () { return current; }
    };
  })();

  // ---------- the cardinal ----------
  // One painting (perched, facing left). In flight he tilts along his path and bobs.
  // Expected later: cardinal-fly-strip (6 frames), cardinal-fly-letter-strip,
  // cardinal-land-strip (4), cardinal-hop-strip (3), cardinal-perched-tilt,
  // cardinal-perched-letter, cardinal-asleep.
  var bird = (function () {
    var anim = null, perched = false;
    function show(on) { css($.cardinal, 'opacity', on ? '1' : '0'); css($.cardinal, 'visibility', on ? 'visible' : 'hidden'); }
    function place(x, y, dir, rot, bob) {
      $.cardinal.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (y + (bob || 0)).toFixed(1) + 'px) rotate(' + (rot || 0).toFixed(2) + 'deg) scale(' + dir + ',1)';
    }
    function bez(p0, p1, p2, p3, t) {
      var u = 1 - t;
      return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
    }
    function fly(path, ms, ease, dir, done) {
      var token = anim = {};
      $.cBird.setAttribute('class', 'flying');
      show(true);
      if (reduced) { place(path[3][0], path[3][1], dir); done(); return; }
      var t0 = null, px = null, py = null, rot = 0;
      function step(ts) {
        if (anim !== token) return; // a newer flight took over
        if (t0 === null) t0 = ts;
        var t = Math.min(1, (ts - t0) / ms), e = ease(t);
        var x = bez(path[0][0], path[1][0], path[2][0], path[3][0], e), y = bez(path[0][1], path[1][1], path[2][1], path[3][1], e);
        if (px !== null && (Math.abs(x - px) + Math.abs(y - py)) > 0.5) {
          // nose up when climbing, down when diving; facing left (dir 1) nose up is clockwise
          var climb = Math.atan2(py - y, Math.abs(x - px)) * 180 / Math.PI;
          var target = clamp(climb * 0.55, -18, 18) * (dir === 1 ? 1 : -1);
          rot += (target - rot) * 0.15;
        }
        px = x; py = y;
        // a gentle bob for the wingbeats he does not have yet, calming as he lands
        var calm = Math.min(1, (1 - t) * 4);
        var bob = Math.sin(ts / 1000 * Math.PI * 2 * 2.6) * 5 * calm;
        place(x, y, dir, rot * calm, bob);
        if (t < 1) MP.nextFrame(step); else { anim = null; place(x, y, dir, 0, 0); done(); }
      }
      MP.nextFrame(step);
    }
    function perchY() { return G.bird.perchY; }
    return {
      // envelope: true when it carries a letter in its beak
      flyIn: function (carry, done) {
        css($.cCarry, 'opacity', carry ? '1' : '0');
        var y = perchY(), x = G.bird.perchX;
        fly([[2100, 110], [1760, -30], [x + 120, y - 260], [x, y]], 3400, function (t) { return 1 - Math.pow(1 - t, 2.4); }, 1, function () {
          $.cBird.setAttribute('class', 'perched landing');
          perched = true;
          setTimeout(function () { $.cBird.setAttribute('class', 'perched'); }, 700);
          if (done) done();
        });
      },
      setDown: function () { // puts the envelope on the rail beside him
        css($.cCarry, 'opacity', '0');
        css($.railEnvelope, 'opacity', '1');
      },
      pickUp: function () { css($.railEnvelope, 'opacity', '0'); css($.cCarry, 'opacity', '1'); },
      clearRail: function () { css($.railEnvelope, 'opacity', '0'); },
      flyOut: function (carry, done) {
        css($.railEnvelope, 'opacity', '0');
        css($.cCarry, 'opacity', carry ? '1' : '0');
        var y = perchY(), x = G.bird.perchX;
        perched = false;
        fly([[x, y], [x + 90, y - 160], [1700, 40], [2140, -160]], 2900, function (t) { return t * t * (1.6 - 0.6 * t); }, -1, function () {
          show(false);
          if (done) done();
        });
      },
      hide: function () { anim = null; perched = false; show(false); },
      isPerched: function () { return perched; }
    };
  })();

  function setLettersVisible(on) { css($.mailLetters, 'opacity', on ? '1' : '0'); }

  MP.scene = { init: init, update: update, yeti: yeti, bird: bird, resetSnow: resetSnow, setLettersVisible: setLettersVisible };
})();
