/*
  scene.js — FRAME. Makes the scene follow time, season and weather, and moves Yeti, the
  cardinal, Blue the cat and the animals by the pond.
  Holds:
    MP.scene.init(svg, stage)       builds the scene (via MP.art), preloads the paintings
    MP.scene.update(cond, dtSec)    sky colours, sun, moon, stars, day/night cross-fade of
                                    the paintings, the season's view, the evening wash,
                                    lantern, mist, clouds, particles
    MP.scene.yeti                   Yeti: his day (rest, naps, sitting up, the rail, a
                                    stretch, patrols), small life while he rests, sleep
                                    at night, and hold/release for a message
                                    (alert, watching, farewell); debug(name) for testing;
                                    pet() and biscuit() for the kids' play porch
    MP.scene.bird                   the cardinal: flyIn, flyOut, the letter in his beak,
                                    the envelope on the rail
    MP.scene.blue                   Blue the cat: her visits along the front of the porch,
                                    and treats() (a tap on her dish): treats drop in, she
                                    comes and eats them; debug(name) for testing
    MP.scene.animals                the pond's animals, which come and go on their own:
                                    ducks, geese, the hen, deer, the heron, juncos on the
                                    rail, a falling leaf. list() the kinds that fit the
                                    view and the weather now, show(kind) brings one out
                                    (debug is the same), quiet(bool) stops and restarts
                                    their own comings, state() says who is out
  Paintings that move are flip-book strips (MP.art.STRIPS) stepped by CSS steps().
  ?fast=1 in the page address makes Yeti's day (and the waits between Blue's visits and
  between the pond's animals) 30 times quicker, to watch it.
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
  // How much of the sun and moon each weather lets through, and how many stars
  var SUNNY = { clear: 1, partly: 0.9, mist: 0.3 };
  var STARS = { clear: 1, partly: 0.35 };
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
  // The ground as it really is in Millerton (ground: 'snow' or 'bare', ice: true or false,
  // both unknown until the weather has been fetched) then corrects the calendar's guess:
  // a winter with no snow shows bare ground, with the pond iced over if it has been cold
  // enough; snow lying in November or March shows the winter view.
  function viewFor(season, m, ground, ice) {
    var v = season === 'spring' ? (m === 3 ? 'thaw' : 'spring') :
            season === 'autumn' ? (m === 11 ? 'late-fall' : 'autumn') :
            MP.art.VIEWS[season] ? season : 'winter';
    if (ground === 'bare' && v === 'winter') return ice === false ? 'late-fall' : 'frozen';
    if (ground === 'snow' && (v === 'late-fall' || v === 'thaw')) return 'winter';
    return v;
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
      // The old view goes only once the new one has really finished fading in (a slow
      // tablet can run the fade late), with a long timer as a backstop.
      var done = false;
      function drop() {
        if (done) return; done = true;
        el.removeEventListener('transitionend', drop);
        if (viewNow !== key) return;
        for (var k in views) {
          if (k !== key && views[k]) { views[k].parentNode.removeChild(views[k]); views[k] = null; }
        }
      }
      if (reduced || el.classList.contains('instant')) drop();
      else { el.addEventListener('transitionend', drop); setTimeout(drop, 20000); }
    });
  }

  // ---------- the season's branch ----------
  var branches = {}, branchNow = null;
  function setBranch(name) {
    if (name === branchNow) return;
    var first = !branchNow, old = branchNow ? branches[branchNow] : null;
    branchNow = name;
    var el = branches[name];
    if (!el) { el = branches[name] = MP.art.branchEl(name); $.branches.appendChild(el); }
    loaded(el).then(function () {
      if (branchNow !== name) return;
      $.branches.appendChild(el);
      if (first || reduced) el.classList.add('instant');
      void el.offsetWidth;
      el.classList.add('on');
      if (old && old !== el) old.classList.remove('on'); // the two cross-fade
    });
  }

  // ---------- the porch: snowy in winter and whenever it snows, dry otherwise ----------
  var porchNow = 'snow';
  function setPorch(key) {
    if (key === porchNow) return;
    porchNow = key;
    var el = $.porchArt.querySelector('[data-porch="' + key + '"]');
    var old = $.porchArt.querySelector('[data-porch="' + (key === 'snow' ? 'dry' : 'snow') + '"]');
    // the new porch goes on top and fades in, then the old one goes
    $.porchArt.appendChild(el);
    el.classList.remove('instant');
    if (reduced) el.classList.add('instant');
    void el.offsetWidth;
    el.classList.add('on');
    setTimeout(function () {
      if (porchNow !== key) return;
      old.classList.add('instant'); old.classList.remove('on');
    }, reduced ? 0 : 2600);
    art.classList.toggle('dry', key === 'dry');
    // the cardinal and the envelope on the rail sit on the rail's top
    var dy = key === 'dry' ? G.bird.dryDY : 0;
    $.railEnvelope.style.top = (G.railEnvelope.y - 21 + dy) + 'px';
    bird.reperch();
  }
  function isDry() { return porchNow === 'dry'; }

  var flashTimer = 0, ready = false, todNight = false, nImgNow = 0;

  function init(svg, stageEl) {
    A = MP.astro; G = MP.art.GEO; stage = stageEl;
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }
    art = MP.art.buildScene(svg);
    // hidden until the first paintings are in, so nothing pops in
    svg.classList.add('loading'); art.classList.add('loading');
    var ids = ['sk0', 'sk1', 'sk2', 'sk3', 'stars', 'constellation', 'moonG', 'moonLit', 'sunG', 'sunDisc', 'overcast'];
    for (var i = 0; i < ids.length; i++) $[ids[i]] = svg.getElementById ? svg.getElementById(ids[i]) : document.getElementById(ids[i]);
    ids = ['views', 'branches', 'mist', 'porchArt', 'lanternLit', 'wash', 'lampGlowG', 'yeti', 'yPose', 'yBreath', 'yWalk', 'yFlip', 'yScale',
      'farYeti', 'fWalk', 'fFlip', 'fScale', 'cardinal', 'cBird', 'railEnvelope', 'mailLetters',
      'blue', 'bWalk', 'bPose', 'dish', 'treats', 'pondLife', 'leafFall', 'railLife', 'feederLife', 'feederName'];
    for (i = 0; i < ids.length; i++) $[ids[i]] = document.getElementById(ids[i]);
    $.svg = svg;
    $.flash = document.getElementById('flash');
    MP.fx.init(document.getElementById('fx'), reduced);
    yeti.start();
    setTimeout(bird.preload, 4500);
    blue.start();
    animals.start();
  }

  function attr(el, name, val) { if (el && el.getAttribute(name) !== String(val)) el.setAttribute(name, val); }
  function css(el, name, val) { if (el && el.style[name] !== String(val)) el.style[name] = val; }

  // first update: load the current view and the pieces, then show the scene
  function firstPaint(key, porch) {
    if (porch === 'dry') { // the first porch is simply there
      porchNow = 'dry';
      var els = $.porchArt.querySelectorAll('.porchL');
      for (var i = 0; i < els.length; i++) els[i].classList.toggle('on', els[i].getAttribute('data-porch') === 'dry');
      art.classList.add('dry');
      $.railEnvelope.style.top = (G.railEnvelope.y - 21 + G.bird.dryDY) + 'px';
    }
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

    // the paintings for this season: the view, its branch, and the porch (snowy in
    // winter or whenever it snows). Weather never changes day or night: that is the sun's.
    var vk = viewFor(cond.season, cond.m, cond.ground, cond.ice);
    var pk = (vk === 'winter' || w === 'snow') ? 'snow' : 'dry';
    if (!ready) { ready = true; firstPaint(vk, pk); } else { setView(vk); setPorch(pk); }
    setBranch(MP.art.BRANCH_FOR[vk] || 'winter');

    // stage classes for CSS (season, weather, lamp, dark)
    var cls = 's-' + cond.season + ' w-' + w + (alt < 3 ? ' lamp-on' : '') + (alt < -3 ? ' dark' : '') + (night > 0.6 ? ' night' : '');
    if (stage.getAttribute('data-cls') !== cls) {
      stage.className = 'stage ' + cls + (stage.className.indexOf('frame-only') >= 0 ? ' frame-only' : '');
      stage.setAttribute('data-cls', cls);
    }

    // colours only when the light has changed enough (quantised key)
    var key = Math.round(alt * 2) + '|' + (morning ? 1 : 0) + '|' + w + '|' + cond.season + '|' + vk;
    if (key !== lastKey) {
      lastKey = key;
      var sk = sample(morning ? MORNING : EVENING, alt, 4);
      for (var i = 0; i < 4; i++) attr($['sk' + i], 'stop-color', grey(sk[i], g, dk));
      attr($.overcast, 'fill', grey(mix(sk[1], '#9aa2aa', 0.55 * day), 0.7, dk * (0.5 + 0.5 * day)));
      attr($.sunDisc, 'fill', mix('#ff9c4a', '#fff6d8', clamp(alt / 14, 0, 1)));

      // day and night paintings: the night image fades in from golden hour (sun 4
      // degrees up) to full night (10 degrees down). Only the sun decides this: a cloudy
      // or stormy day keeps the day paintings (the grey wash below darkens them), and a
      // cloudy night keeps the night ones.
      var nImg = smooth(clamp((4 - alt) / 14, 0, 1));
      art.style.setProperty('--night', nImg.toFixed(3));
      nImgNow = nImg;
      attr(art, 'data-tod', nImg <= 0.001 ? 'day' : nImg >= 0.999 ? 'night' : 'mix');
      // Blue's layer is outside #art: it gets the same day and night
      $.blue.style.setProperty('--night', nImg.toFixed(3));
      attr($.blue, 'data-tod', art.getAttribute('data-tod'));
      todNight = nImg >= 0.999;
      // the dawn and dusk wash, greyed by the weather
      var t = sample(morning ? WASH_AM : WASH_PM, alt, 2);
      var washCol = mix(t[0], '#4c5662', clamp(g * day * 1.2, 0, 1));
      var washOp = t[1] * (1 - g * 0.5) + g * 0.16 * day + (w === 'storm' ? 0.12 * day : 0);
      css($.wash, 'backgroundColor', washCol);
      css($.wash, 'opacity', washOp.toFixed(3));
    }

    // sun
    var sp = sunScreen(alt, sun.az);
    attr($.sunG, 'transform', 'translate(' + sp[0].toFixed(1) + ',' + sp[1].toFixed(1) + ')');
    attr($.sunG, 'opacity', (alt > -3 ? (SUNNY[w] || 0) : 0).toFixed(2));
    // moon, correct phase
    var moon = A.moonInfo(cond.y, cond.m, cond.d, cond.minutes);
    var mp = sunScreen(moon.alt, moon.az);
    attr($.moonG, 'transform', 'translate(' + mp[0].toFixed(1) + ',' + mp[1].toFixed(1) + ')');
    attr($.moonLit, 'd', moonPath(moon.phase, 34));
    var mOp = moon.alt > -2 && moon.illum > 0.03 ? (0.35 + 0.65 * night) * (SUNNY[w] || 0) : 0;
    attr($.moonG, 'opacity', mOp.toFixed(2));
    // stars and the constellation: only in a clear sky (a few through broken cloud),
    // never under overcast, mist, rain, storm or snow
    attr($.stars, 'opacity', (night * (STARS[w] || 0)).toFixed(2));
    attr($.constellation, 'opacity', (night > 0.9 && w === 'clear') ? '0.85' : '0');
    // the lantern: lit from a little before sunset
    var lamp = clamp((3 - alt) / 8, 0, 1);
    // the night porches are painted with the lantern lit: the light in the glass is only
    // added over the day painting (dusk), and the glow on the porch stays subtle
    css($.lampGlowG, 'opacity', lamp.toFixed(2));
    css($.lanternLit, 'opacity', (lamp * (1 - nImgNow)).toFixed(2));
    // overcast deck
    attr($.overcast, 'opacity', ({ overcast: 0.9, rain: 0.95, storm: 1, snow: 0.8, mist: 0.6 })[w] || 0);
    // mist: chosen weather, or a soft valley mist after dawn in the green seasons
    var mistOp = 0;
    if (w === 'mist') mistOp = 0.95;
    else if (w === 'rain') mistOp = 0.3;
    else if (morning && cond.season !== 'winter' && (w === 'clear' || w === 'partly')) mistOp = 0.5 * clamp(1 - Math.abs(alt - 3) / 9, 0, 1);
    mistOp *= 1 - 0.65 * nImgNow; // pale mist would glow at night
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

    yeti.ambient(alt, w, todNight);
    bird.night(todNight);
    animals.ambient(vk, w, alt, cond);
    return { alt: alt, night: night, morning: morning, times: times };
  }

  // The painted porch carries its own snow, so there is no snow to build up or reset.
  function resetSnow() { }

  // ---------- timing ----------
  // ?fast=1 divides every wait of Yeti's day (minutes) by 30 so it can be watched.
  var FAST = /[?&]fast=1\b/.test(location.search) ? 30 : 1;
  function now() { return Date.now(); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function mins(a, b) { return rand(a, b) * 60000 / FAST; }     // a wait of Yeti's day
  function life(a, b) { return rand(a, b) / Math.min(FAST, 3); } // small idle life, in ms
  // a timeout that waits out a hidden page (the stage is paused, so animations are too)
  function later(ms, fn) {
    return setTimeout(function chk() { if (document.hidden) setTimeout(chk, 1000); else fn(); }, ms);
  }

  // ---------- flip-book strips ----------
  // A strip is a row of frames in one image (porch/art/<name>-day/-night.webp, table
  // MP.art.STRIPS). Its box shows one frame; the reel inside (both images) is moved by a
  // CSS animation with steps(), so frames change on the compositor and day and night
  // stay in step. Continuous motion (walking along the porch) is a separate transform.
  var keySheet = null, keysMade = {};
  function keyRule(name, body) {
    if (keysMade[name]) return name;
    if (!keySheet) {
      var st = document.createElement('style');
      st.id = 'porchKeys';
      document.head.appendChild(st);
      keySheet = st.sheet;
    }
    keySheet.insertRule('@keyframes ' + name + ' { ' + body + ' }', keySheet.cssRules.length);
    keysMade[name] = true;
    return name;
  }
  function nm(v) { return String(Math.round(v)).replace('-', 'm'); }
  function stepKeys(fw, a, b) {
    return keyRule('st' + fw + '_' + nm(a) + '_' + nm(b),
      'from { transform: translateX(' + (-a * fw) + 'px); } to { transform: translateX(' + (-b * fw) + 'px); }');
  }

  function player(box, S) {
    var reel = box.firstChild, tok = 0, loop = null, p = { n: S.n, frame: 0 };
    function set(i) {
      reel.style.animation = 'none';
      reel.style.transform = 'translateX(' + (-i * S.fw) + 'px)';
      p.frame = i;
    }
    p.show = function (i) { tok++; loop = null; set(i); };
    // o: { from, to, fps } plays once and resolves on the last frame (which stays);
    // { loop: true, fps, reverse } cycles until stop(); with from and to it cycles only
    // those frames (the hen's three walking poses, say).
    p.play = function (o) {
      var my = ++tok, fps = o.fps || 8;
      if (o.loop) {
        var l0 = o.from || 0, ln = (o.to != null ? o.to : S.n - 1) - l0 + 1;
        loop = { t0: now(), fps: fps, reverse: !!o.reverse, from: l0, n: ln };
        if (reduced) { set(l0); return Promise.resolve(); }
        reel.style.transform = '';
        reel.style.animation = (o.reverse ? stepKeys(S.fw, l0 + ln - 1, l0 - 1) : stepKeys(S.fw, l0, l0 + ln)) +
          ' ' + (ln / fps).toFixed(3) + 's steps(' + ln + ') infinite';
        return Promise.resolve();
      }
      loop = null;
      var a = o.from != null ? o.from : 0, b = o.to != null ? o.to : S.n - 1, k = Math.abs(b - a);
      if (!k || reduced) { set(b); return Promise.resolve(); }
      var dur = k / fps;
      set(a);
      void reel.offsetWidth;
      reel.style.transform = '';
      reel.style.animation = stepKeys(S.fw, a, b) + ' ' + dur.toFixed(3) + 's steps(' + k + ') forwards';
      return new Promise(function (res) {
        var done = false;
        function end() {
          if (done) return;
          done = true;
          reel.removeEventListener('animationend', onEnd);
          if (my === tok) set(b);
          res();
        }
        function onEnd(e) { if (e.target === reel) end(); }
        reel.addEventListener('animationend', onEnd);
        later(dur * 1000 + 700, end);
      });
    };
    // stop a loop on the frame on screen (or on the frame asked for)
    p.stop = function (at) {
      tok++;
      if (loop && at == null) {
        var f = Math.floor((now() - loop.t0) / 1000 * loop.fps) % loop.n;
        at = loop.reverse ? loop.from + loop.n - 1 - f : loop.from + f;
      }
      loop = null;
      set(at == null ? p.frame : at);
    };
    return p;
  }

  // Slide an element along x (translateX) at a steady pace: a CSS animation, so it pauses
  // with the page. Returns a promise; stopMoves() halts every slide where it is. who:
  // whose slide it is ('yeti' when left out, or 'blue'), so each stops only their own.
  var moves = [];
  function xOf(el) {
    var m = /matrix\(([^)]+)\)/.exec(getComputedStyle(el).transform || '');
    return m ? parseFloat(m[1].split(',')[4]) : 0;
  }
  function moveX(el, x0, x1, ms, who) {
    el.style.animation = 'none';
    el.style.transform = 'translateX(' + x1 + 'px)';
    if (reduced || ms <= 0 || x0 === x1) return Promise.resolve(x1);
    void el.offsetWidth;
    var name = keyRule('mv_' + nm(x0) + '_' + nm(x1),
      'from { transform: translateX(' + x0 + 'px); } to { transform: translateX(' + x1 + 'px); }');
    el.style.animation = name + ' ' + (ms / 1000).toFixed(3) + 's linear forwards';
    return new Promise(function (res) {
      var mv = { el: el, done: false, who: who || 'yeti' };
      function end(x) {
        if (mv.done) return;
        mv.done = true;
        el.removeEventListener('animationend', onEnd);
        moves = moves.filter(function (m) { return m !== mv; });
        el.style.transform = 'translateX(' + x + 'px)';
        el.style.animation = 'none';
        res(x);
      }
      function onEnd(e) { if (e.target === el) end(x1); }
      mv.stop = function () { end(xOf(el)); };
      el.addEventListener('animationend', onEnd);
      later(ms + 800, function () { end(x1); });
      moves.push(mv);
    });
  }
  // The same for a slide across the picture: from one whole transform to another (a place
  // and a size), at a steady pace. Stopped, it stays where it had got to.
  function moveP(el, t0, t1, ms, who) {
    el.style.animation = 'none';
    el.style.transform = t1;
    if (reduced || ms <= 0 || t0 === t1) return Promise.resolve();
    void el.offsetWidth;
    var name = keyRule('mp_' + (t0 + '_' + t1).replace(/[^0-9a-z]+/g, '_'), 'from { transform: ' + t0 + '; } to { transform: ' + t1 + '; }');
    el.style.animation = name + ' ' + (ms / 1000).toFixed(3) + 's linear forwards';
    return new Promise(function (res) {
      var mv = { el: el, done: false, who: who || 'yeti' };
      function end(t) {
        if (mv.done) return;
        mv.done = true;
        el.removeEventListener('animationend', onEnd);
        moves = moves.filter(function (m) { return m !== mv; });
        el.style.transform = t;
        el.style.animation = 'none';
        res();
      }
      function onEnd(e) { if (e.target === el) end(t1); }
      mv.stop = function () { end(getComputedStyle(el).transform); };
      el.addEventListener('animationend', onEnd);
      later(ms + 800, function () { end(t1); });
      moves.push(mv);
    });
  }
  function stopMoves(who) {
    var m = moves.filter(function (v) { return v.who === (who || 'yeti'); });
    for (var i = 0; i < m.length; i++) m[i].stop();
  }

  // ---------- Yeti ----------
  // Lying on his blanket he is one of the lying paintings (all the same framing), with
  // slow breathing on top and small life: a blink, an ear flick, a tail swish, a look
  // round at the room. A small scheduler gives him a day: mostly resting, naps, sitting
  // up, standing at the rail, a stretch, and now and then a patrol: up, along the porch
  // and out past the right post, seen far off on the lawn by the pond, and back. At night
  // he sleeps. A message always brings him back to the blanket, alert, then watching.
  // MP.scene.yeti.debug('patrol' | 'return' | 'far' | 'sit' | 'rail' | 'stretch' |
  // 'shake' | 'nap' | 'side' | 'sleep' | 'rest') runs one part of his day now.
  // For the kids' play porch (kids-porch.html): debug('explore') is a patrol without the
  // long waits, debug('home') calls him back to the blanket, pet() is a pat (he looks
  // round at you and wags) and biscuit() gives him one (he sits up and it is tossed to him).
  var yeti = (function () {
    var LIE = { resting: 'yeti-resting', blink: 'yeti-blink', alert: 'yeti-alert', watching: 'yeti-watching',
      asleep: 'yeti-asleep', 'asleep-side': 'yeti-asleep-side', 'asleep-lit': 'yeti-asleep-lit' };
    var LIE_STRIP = { ears: 'yeti-ears', headturn: 'yeti-headturn', tail: 'yeti-tail' };
    var UP_STRIP = { getup: 'yeti-getup', walk: 'yeti-walk', sit: 'yeti-sit', stretch: 'yeti-stretch', shake: 'yeti-shake' };
    var UP = { sitting: 'yeti-sitting', lookback: 'yeti-sitting-lookback', snow: 'yeti-snow', rail: 'yeti-standing-rail' };
    var OFF_L = -1000, offSide = 1;   // out past the left post; which side he last went out of sight on
    var OFF_X = 1960;                 // walked out past the right post, out of the picture
    var STRIDE = 380, WALK_FPS = 9;   // stage px a walk cycle (8 frames), so feet do not slide
    var items = {}, cur = null, z = 1;
    var where = 'lie', pose = 'resting', X = 0, flipDir = 1;
    var alt = 30, weather = 'clear', todNight = false, started = false;

    function item(k) {
      if (items[k]) return items[k];
      var d = document.createElement('div'), it = { key: k, el: d };
      d.className = 'yItem';
      if (LIE[k]) {
        it.g = 'lie';
        d.innerHTML = k === 'asleep-lit' ? MP.art.solo(LIE[k], ' width="840" height="553"') : MP.art.pair(LIE[k], ' width="840" height="553"');
        $.yBreath.appendChild(d);
      } else if (LIE_STRIP[k] || UP_STRIP[k]) {
        var name = LIE_STRIP[k] || UP_STRIP[k];
        it.g = LIE_STRIP[k] ? 'lie' : 'up';
        it.S = MP.art.STRIPS[name];
        var box = MP.art.stripEl(name);
        d.appendChild(box);
        it.strip = player(box, it.S);
        (it.g === 'lie' ? $.yBreath : $.yScale).appendChild(d);
      } else {
        it.g = 'up';
        d.innerHTML = MP.art.pair(UP[k], ' width="680" height="500"');
        $.yScale.appendChild(d);
      }
      items[k] = it;
      return it;
    }
    function ready(it) {
      return Promise.race([loaded(it.el), new Promise(function (r) { setTimeout(r, 2500); })]);
    }
    function classes() {
      var c = cur ? (cur.g === 'up' ? 'y-up' : (/^asleep/.test(cur.key) ? 'y-asleep' : 'y-lie')) : 'y-away';
      if ($.yeti.className !== c) $.yeti.className = c;
    }
    // Show one painting or strip (at frame f), fading it in over the one before (ms).
    function swap(k, ms, f) {
      var it = k ? item(k) : null;
      return (it ? ready(it) : Promise.resolve()).then(function () {
        if (it && it.strip && f != null) it.strip.show(f);
        if (it === cur) return;
        var prev = cur;
        cur = it;
        if (it) {
          it.el.style.zIndex = ++z;
          it.el.style.transition = ms ? 'opacity ' + ms + 'ms ease' : 'none';
          void it.el.offsetWidth;
          it.el.classList.remove('out');
          it.el.classList.add('on');
        }
        if (prev) {
          if (ms) {
            // the old one fades out under the new one: alone to nothing, or in the second
            // half of the fade, so a head that moves does not linger and then pop away
            prev.el.style.transition = 'opacity ' + (it ? ms / 2 : ms) + 'ms ease' + (it ? ' ' + ms / 2 + 'ms' : '');
            prev.el.classList.add('out');
            setTimeout(function () { if (cur !== prev) prev.el.classList.remove('on'); prev.el.classList.remove('out'); }, ms + 30);
          } else prev.el.classList.remove('on', 'out');
        }
        classes();
        if (ms) return new Promise(function (r) { setTimeout(r, reduced ? 1200 : ms); });
      });
    }
    // play a strip from frame a to b (reduced motion: simply fade to its last frame)
    function strip(k, a, b, fps, fade) {
      if (reduced) return swap(k, 1200, b);
      return swap(k, fade || 0, a).then(function () { return item(k).strip.play({ from: a, to: b, fps: fps }); });
    }
    function setFlip(d) {
      flipDir = d;
      $.yFlip.style.transform = d < 0 ? 'scaleX(-1)' : '';
    }
    function lyingPose(p) { // resting / alert / watching / asleep / asleep-side
      if (p === 'asleep' && todNight) p = 'asleep-lit';
      return p;
    }
    function setPose(p, ms) { pose = p; return swap(lyingPose(p), ms); }

    // ---- waits that a message (or a debug call) can cut short ----
    var R = 0, stepP = Promise.resolve(), waits = [], calm = false;
    function sleep(ms) {
      return new Promise(function (res) {
        var w = { res: res };
        w.t = setTimeout(function () { waits = waits.filter(function (x) { return x !== w; }); res(); }, ms);
        waits.push(w);
      });
    }
    function cancel() {
      R++;
      calm = false;
      var w = waits; waits = [];
      for (var i = 0; i < w.length; i++) { clearTimeout(w[i].t); w[i].res(); }
      stopMoves();
      idleStop();
    }
    // run steps one after another while this routine is still the current one
    function run(steps) {
      var id = ++R, p = Promise.resolve();
      steps.forEach(function (fn) {
        p = p.then(function () {
          if (id !== R) return;
          stepP = Promise.resolve(fn()).catch(function (e) { if (window.console) console.error(e); });
          return stepP;
        });
      });
      return p.then(function () { return id === R; });
    }

    // ---- getting up, lying down, walking ----
    function getUp() {
      calm = false; idleStop();
      return strip('getup', 0, 5, 7, 160).then(function () { where = 'up'; });
    }
    function lieDown() {
      return strip('getup', 5, 0, 7).then(function () { return setPose('resting', 200); }).then(function () { where = 'lie'; });
    }
    function walkTo(x1, dir, hurry) {
      setFlip(dir);
      where = 'walking';
      var fps = hurry ? 13 : WALK_FPS, speed = STRIDE * fps / 8;
      if (reduced) { // he does not walk: he simply goes, or comes
        X = x1;
        return swap(null, 1200).then(function () { $.yWalk.style.transform = 'translateX(' + x1 + 'px)'; return x1; });
      }
      var w = item('walk');
      return swap('walk', 0).then(function () {
        w.strip.play({ loop: true, fps: fps });
        return moveX($.yWalk, X, x1, Math.abs(x1 - X) / speed * 1000);
      }).then(function (x) {
        X = x;
        w.strip.stop(0);
        return x;
      });
    }
    function walkOut() {
      return walkTo(OFF_X, 1).then(function (x) {
        if (x >= OFF_X - 1) { where = 'off'; offSide = 1; return swap(null, 0); }
      });
    }
    // back onto the blanket from wherever he is (also the start of a message)
    function walkBack(hurry) {
      // off to the right he comes back the way he went; after his rounds he comes in from the left
      if (where === 'off') { X = offSide < 0 ? OFF_L : OFF_X; $.yWalk.style.transform = 'translateX(' + X + 'px)'; }
      offSide = 1;
      return walkTo(0, X < 0 ? 1 : -1, hurry).then(function () {
        setFlip(1); // turns round on the blanket
        where = 'up';
        return swap(reduced ? null : 'getup', 0, 5);
      }).then(function () {
        if (!hurry && weather === 'snow') return shake();
      }).then(lieDown);
    }
    function shake() {
      return strip('shake', 0, 4, 8, 120).then(function () { return sleep(500); })
        .then(function () { return swap('getup', 160, 5); });
    }
    function sitUp() {
      return getUp().then(function () { return strip('sit', 0, 3, 6); })
        .then(function () { return swap('sitting', 0); }).then(function () { where = 'sit'; });
    }
    function sitDown() {
      return (cur && cur.key !== 'sitting' ? swap('sitting', 500) : Promise.resolve())
        .then(function () { return strip('sit', 3, 0, 6); })
        .then(function () { where = 'up'; return swap('getup', 0, 5); }).then(lieDown);
    }
    function fromRail() {
      return swap('getup', 500, 5).then(function () { where = 'up'; }).then(lieDown);
    }
    // whatever he is doing, end on the blanket, lying
    function comeBack(hurry) {
      calm = false; idleStop();
      // called home from his rounds: he trots out of the picture, then onto the porch
      if (where === 'off' && $.farYeti.classList.contains('on') && !reduced) return farRunOut().then(function () { return walkBack(hurry); });
      farHide();
      if (where === 'lie') return Promise.resolve();
      if (where === 'sit') return sitDown();
      if (where === 'rail') return fromRail();
      if (where === 'up') { setFlip(1); return lieDown(); }
      return walkBack(hurry);  // walking, or away
    }

    // ---- far off on the lawn ----
    var far = { items: {}, cur: null };
    function farItem(k) {
      if (far.items[k]) return far.items[k];
      var d = document.createElement('div'), it = { el: d };
      d.className = 'fItem';
      if (k === 'walk') {
        var box = MP.art.stripEl('yeti-far-walk');
        d.appendChild(box);
        it.strip = player(box, MP.art.STRIPS['yeti-far-walk']);
      } else d.innerHTML = MP.art.pair('yeti-far-sit', ' width="136" height="100"');
      $.fScale.appendChild(d);
      far.items[k] = it;
      return it;
    }
    function farShow(k) {
      var it = farItem(k);
      if (far.cur && far.cur !== it) far.cur.el.classList.remove('on');
      it.el.classList.add('on');
      far.cur = it;
    }
    function farHide() {
      if (!$.farYeti) return;
      $.farYeti.classList.remove('on');
      var w = far.items.walk;
      clearTimeout(far.stopT);
      if (w) far.stopT = setTimeout(function () { w.strip.stop(0); }, 1300);
    }
    var FAR_STEP = 20, FAR_FPS = 6; // px per cycle (4 frames)
    // His rounds: one unbroken walk across the yard, legs going the whole way. He is never
    // faded in or out and never on the water: he walks into the picture from behind the
    // right-hand porch post (the way he left the porch), goes round the back of the coop
    // and left along the pond's near shore, a little back from the water's edge. At the
    // left end of the shore he stops, turns round and comes back down the left side of the
    // yard towards the rail, then turns again and walks along the rail, in front of the
    // bushes, out behind the left-hand post; he comes home onto the porch from that side. On the way he stops to sniff at things (nose down a few seconds) and
    // twice sits to look at the water. A point is [x, y of his feet, a stop, what its y
    // goes by], laid out on the winter view. The views are not aligned, so each y moves
    // with its own view: 'c' with the coop, 'n' with the near bank, the rest with the
    // lawn line. His size follows how far up the picture he is (1 at the rail).
    // While he is out, the part of him behind the coop's solid wall is cut away (COOP_WALL:
    // the wall inside the coop's painting, left, right and height), so he passes behind it.
    var COOP_WALL = [56, 154, 86];
    var ROUND = [[1905, 722], [1770, 706, 0, 'c'], [1700, 697, 0, 'c'], [1604, 696, 0, 'c'], [1572, 694, 'sniff', 'c'], [1500, 690, 0, 'n'],
      [1400, 694, 'sniff', 'n'], [1263, 696, 'sit', 'n'], [1130, 694, 'sniff', 'n'], [1000, 692, 'sniff', 'n'], [950, 710, 0, 'n'], [830, 710, 'sniff', 'n'],
      [704, 686, 'sit', 'n'], [560, 682, 'sniff', 'n'], [660, 708], [770, 736, 'sniff'], [400, 738], [250, 738, 'sniff'], [30, 738]];
    // A fifth entry would mark a stretch he walks facing the other way (none does now).
    // LEFT_FROM: where the walk down the left side begins.
    var LEFT_FROM = 13;    function farTf(p) { return 'translate(' + p[0] + 'px,' + p[1] + 'px) scale(' + p[2] + ')'; }
    function farWalkOn() { clearTimeout(far.stopT); farShow('walk'); farItem('walk').strip.play({ loop: true, fps: FAR_FPS }); }
    function farSeg(a, b) {
      var d = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
      if (Math.abs(b[0] - a[0]) > 8) $.fFlip.style.transform = (b[0] < a[0]) !== !!b[4] ? 'scaleX(-1)' : '';
      return moveP($.fWalk, farTf(a), farTf(b), d / (FAR_STEP * FAR_FPS / 4 * (a[2] + b[2]) / 2) * 1000);
    }
    function farStop(my, what) {
      var w = farItem('walk');
      w.strip.stop(0);
      if (what === 'sit') { farShow('sit'); return sleep(rand(18000, 30000)).then(function () { if (R === my) farWalkOn(); }); }
      w.el.classList.remove('sniff'); void w.el.offsetWidth; w.el.classList.add('sniff');     // nose to the ground
      return sleep(3400).then(function () { w.el.classList.remove('sniff'); if (R === my) farWalkOn(); });
    }
    function farRound(from) {
      var my = R, V = MP.art.VIEWS[viewNow] || MP.art.VIEWS.winter, v = V.far;
      var by = { c: V.coop[1] - 706, n: V.bank[1] - 690 }, dy = v[2] - 722;
      var pts = ROUND.map(function (p) {
        return [p[0], p[1] + (p[3] ? by[p[3]] : dy), Math.round(Math.max(0.4, Math.min(1, 0.4 + (p[1] - 500) / 222 * 0.6)) * 100) / 100, p[2], p[4]];
      }).slice(from > 0 ? from : 0);
      $.farYeti.style.transform = 'none';
      $.farYeti.style.clipPath = reduced ? '' : 'path(evenodd, "M0 0H1920V1080H0Z M' + (V.coop[0] + COOP_WALL[0]) + ' ' + (V.coop[1] - COOP_WALL[2]) +
        'H' + (V.coop[0] + COOP_WALL[1]) + 'V' + V.coop[1] + 'H' + (V.coop[0] + COOP_WALL[0]) + 'Z")';
      $.fWalk.style.animation = 'none';
      if (reduced) {                         // no walking: he is simply seen sitting by the pond a while
        $.fWalk.style.transform = farTf([v[1], v[2], 1]);
        farShow('sit'); $.farYeti.classList.add('on');
        return sleep(mins(1, 2)).then(function () { if (R === my) farHide(); return sleep(1300); });
      }
      $.fWalk.style.transform = farTf(pts[0]);
      $.fFlip.style.transform = 'scaleX(-1)';
      farWalkOn();
      var p = ready(farItem('walk')).then(function () { if (R === my) $.farYeti.classList.add('on'); });
      pts.slice(1).forEach(function (b, i) {
        p = p.then(function () { if (R === my) return farSeg(pts[i], b); })
          .then(function () { if (R === my && b[3]) return farStop(my, b[3]); });
      });
      return p.then(function () { if (R === my) { farHide(); offSide = -1; } });   // by now he is behind the left post
    }
    // Called in while he is out there: from wherever he has got to he trots straight to
    // the nearer porch post and out of the picture behind it (never faded away), and comes
    // onto the porch from that side.
    function farRunOut() {
      var m = /matrix\(([^)]+)\)/.exec(getComputedStyle($.fWalk).transform || ''), a = m ? m[1].split(',').map(parseFloat) : null;
      var w = farItem('walk'), v = (MP.art.VIEWS[viewNow] || MP.art.VIEWS.winter).far;
      if (!a) { farHide(); return sleep(1300); }
      var from = [a[4], a[5], a[0]], left = from[0] < 965, to = left ? [30, v[2] + 16, 1] : [1905, v[2], 1];
      var d = Math.sqrt((to[0] - from[0]) * (to[0] - from[0]) + (to[1] - from[1]) * (to[1] - from[1]));
      w.el.classList.remove('sniff');
      clearTimeout(far.stopT); farShow('walk'); w.strip.play({ loop: true, fps: 12 });
      $.fFlip.style.transform = left ? 'scaleX(-1)' : '';
      return moveP($.fWalk, farTf(from), farTf(to), d / (FAR_STEP * FAR_FPS / 4 * 2.2 * (from[2] + 1) / 2) * 1000)
        .then(function () { farHide(); offSide = left ? -1 : 1; });
    }
    // ---- small life while he rests ----
    var idleTok = 0, idleBusy = false;
    function idleStop() {
      idleTok++;
      if (idleBusy && cur && (cur.key === 'blink' || LIE_STRIP[cur.key])) swap('resting', 0);
      idleBusy = false;
    }
    function idleOK() { return calm && !idleBusy && pose === 'resting' && where === 'lie' && !document.hidden && !reduced; }
    function blinkLoop() {
      later(life(4000, 9000), function () {
        if (idleOK()) {
          var t = idleTok;
          idleBusy = true;
          swap('blink', 0).then(function () {
            setTimeout(function () { if (t === idleTok) { swap('resting', 0); idleBusy = false; } }, 180);
          });
        }
        blinkLoop();
      });
    }
    function lifeLoop() {
      later(life(14000, 45000), function () {
        if (idleOK()) {
          var t = idleTok, r = Math.random(), p;
          function ok() { return t === idleTok; }
          idleBusy = true;
          if (r < 0.4) { // his floppy ears shift back a little and settle (rest, back, rest)
            p = strip('ears', 0, 2, 4);
          } else if (r < 0.75) { // a slow tail swish
            p = strip('tail', 0, 2, 7).then(function () { if (ok()) return item('tail').strip.play({ from: 2, to: 0, fps: 7 }); })
              .then(function () { if (ok()) return item('tail').strip.play({ from: 0, to: 3, fps: 7 }); });
          } else { // a look at the room, and back to the view
            p = strip('headturn', 0, 2, 5).then(function () { if (ok()) return sleep(rand(1500, 3500)); })
              .then(function () { if (ok()) return item('headturn').strip.play({ from: 2, to: 3, fps: 5 }); });
          }
          p.then(function () { if (ok()) { swap('resting', 0); idleBusy = false; } });
        }
        lifeLoop();
      });
    }

    // ---- his day ----
    var nextPatrol = 0, nightOut = true, msg = false, holdS = null, back = true, holdSince = 0;
    // After he is asked to do something (a play button, a tap, a pat) he stays on the porch
    // until this time. Without it a round that was already due began the moment the
    // asked-for move ended, so every command looked as if it sent him away.
    var stayUntil = 0;
    function isNight() { return alt < -6; }
    function rest(a, b) {
      return [
        function () { where = 'lie'; return pose === 'resting' ? null : setPose('resting', 900); },
        function () { calm = true; return sleep(mins(a, b)); },
        function () { calm = false; idleStop(); }
      ];
    }
    var ROUTINES = {
      rest: function () { return rest(3, 10); },
      nap: function () {
        var side = Math.random() < 0.35;
        return [
          function () { return setPose('asleep', 1100); },
          function () { return sleep(mins(side ? 5 : 10, side ? 12 : 30)); },
          function () { if (side) return setPose('asleep-side', 1100); },
          function () { if (side) return sleep(mins(5, 15)); },
          function () { return setPose('resting', 800); },
          function () { if (Math.random() < 0.6 && !isNight()) return getUp().then(stretchUp).then(lieDown); }
        ];
      },
      sit: function () {
        return [sitUp,
          function () { return sleep(mins(1, 3)); },
          function () { if (Math.random() < 0.5) return swap('lookback', 450).then(function () { return sleep(rand(6000, 20000) / Math.min(FAST, 3)); }).then(function () { return swap('sitting', 450); }); },
          function () { return sleep(mins(1, 3)); },
          function () { if (weather === 'snow') return swap('snow', 4000).then(function () { return sleep(mins(1, 2)); }); },
          sitDown];
      },
      rail: function () {
        return [getUp,
          function () { return swap('rail', 500).then(function () { where = 'rail'; }); },
          function () { return sleep(mins(1, 4)); },
          fromRail];
      },
      stretch: function () { return [getUp, stretchUp, lieDown]; },
      shake: function () { return [getUp, shake, lieDown]; },
      patrol: function () {
        return [getUp,
          function () { return sleep(600); },
          walkOut,
          function () { return sleep(rand(2000, 3500)); },      // round the corner of the house
          farRound,                                             // across the yard by the pond
          function () { return sleep(rand(8000, 15000)); },      // round the house to the porch's left end
          function () { return walkBack(false); },
          function () { nextPatrol = now() + mins(20, 40); }];
      },
      // At night he is a guardian at work: about half the night out on his rounds, the
      // other half asleep on the blanket. One round is one walk of the yard and the pond
      // (three to five minutes all told), so he sleeps about as long and goes again.
      nightPatrol: function () {
        return [function () { if (/^asleep/.test(pose)) return setPose('resting', 1500); }, getUp, function () { return sleep(600); }, walkOut,
          function () { return sleep(rand(2000, 3500)); }, farRound, function () { return sleep(rand(8000, 15000)); },
          function () { return walkBack(false); }];
      },
      nightSleep: function () {
        return [
          function () { return setPose(pose === 'asleep-side' ? 'asleep-side' : 'asleep', 2500); },
          function () { return sleep(mins(3, 5)); },
          function () { if (Math.random() < 0.3) return setPose(pose === 'asleep' ? 'asleep-side' : 'asleep', 3000); }
        ];
      },
      far: function () { return [farRound]; },
      // only the end of his rounds: from the left end of the shore, down the left side and home
      leftside: function () { return [function () { return farRound(LEFT_FROM); }, function () { return sleep(rand(8000, 15000)); }, function () { return walkBack(false); }]; },
      // straight out to the pond and back, for a child who is watching
      explore: function () {
        return [getUp,
          function () { return sleep(400); },
          walkOut,
          function () { return sleep(1200); },
          farRound,
          function () { return sleep(800); },
          function () { return walkBack(false); }];
      },
      home: function () { return rest(1, 3); },
      side: function () { return [function () { return setPose('asleep-side', 1000); }, function () { return sleep(mins(5, 15)); }]; },
      'return': function () { return [function () { return walkBack(false); }]; },
      sleep: function () {
        return [
          function () { return setPose(pose === 'asleep-side' ? 'asleep-side' : 'asleep', 2500); },
          function () { return sleep(mins(20, 60)); },
          function () { if (Math.random() < 0.3) return setPose(pose === 'asleep' ? 'asleep-side' : 'asleep', 3000); }  // a rare turn
        ];
      }
    };
    function stretchUp() {
      return strip('stretch', 0, 2, 4).then(function () { return sleep(1300); })
        .then(function () { return item('stretch').strip.play({ from: 2, to: 3, fps: 4 }); })
        .then(function () { return swap('getup', 0, 5); });
    }
    function choose() {
      if (isNight()) {                       // turn and turn about: a sleep, then his rounds
        if (bird.isPerched() || msg || now() < stayUntil) return ROUTINES.nightSleep();
        nightOut = !nightOut;
        return nightOut ? ROUTINES.nightPatrol() : ROUTINES.nightSleep();
      }
      nightOut = true;                       // so each night begins with a sleep
      if (/^asleep/.test(pose)) return [function () { return setPose('resting', 1500); }].concat(rest(1, 3));
      if (!nextPatrol) nextPatrol = now() + mins(10, 25);    // by day: rounds of the yard every half hour or so
      if (now() >= nextPatrol && now() >= stayUntil && !bird.isPerched() && !msg) return ROUTINES.patrol();
      var r = Math.random();
      if (r < 0.5) return ROUTINES.rest();
      if (r < 0.68) return ROUTINES.nap();
      if (r < 0.82) return ROUTINES.sit();
      if (r < 0.93) return ROUTINES.rail();
      return ROUTINES.stretch();
    }
    function next() {
      if (msg) return;
      run(choose()).then(function (ok) { if (ok && !msg) next(); });
    }
    function restart(first) {
      if (msg) return;
      run(first || rest(0.5, 2)).then(function (ok) { if (ok && !msg) next(); });
    }

    // ---- a pat and a biscuit (the kids' play porch) ----
    // One at a time: while he is answering, another tap is not queued (busyUntil is
    // also a backstop, in case something else cut the answer short).
    var patUntil = 0, biscuitUntil = 0, biscuitBox = null;
    function wag() { // a quick happy tail: up, and to and fro
      var t = item('tail').strip;
      return strip('tail', 0, 2, 10).then(function () { return t.play({ from: 2, to: 1, fps: 10 }); })
        .then(function () { return t.play({ from: 1, to: 2, fps: 10 }); })
        .then(function () { return t.play({ from: 2, to: 1, fps: 10 }); })
        .then(function () { return t.play({ from: 1, to: 2, fps: 10 }); })
        .then(function () { return t.play({ from: 2, to: 0, fps: 10 }); });
    }
    function patSteps() {
      if (where === 'sit') { // sitting up: he looks round at you, and stays sitting a while
        return [
          function () { return swap('lookback', 300); },
          function () { return sleep(1700); },
          function () { patUntil = 0; return swap('sitting', 300); },
          function () { return sleep(rand(6000, 12000)); },
          sitDown];
      }
      return [
        function () { where = 'lie'; if (pose !== 'resting' || !cur || cur.key !== 'resting') return setPose('resting', /^asleep/.test(pose) ? 500 : 0); },
        function () { return strip('headturn', 0, 2, 7); },            // he looks round at you
        function () { return sleep(1100); },
        function () { return reduced ? null : item('headturn').strip.play({ from: 2, to: 3, fps: 7 }); },
        wag,
        function () { patUntil = 0; return swap('resting', 0); }
      ].concat(rest(0.4, 1.2));
    }
    // The biscuit (biscuit-day/-night.webp, drawn by build-art.py like Blue's treats) is
    // tossed in an arc to his mouth as he sits: frame.css moves it (#yBiscuit.toss).
    function toss() {
      if (!biscuitBox) {
        biscuitBox = document.createElement('div');
        biscuitBox.id = 'yBiscuit';
        biscuitBox.innerHTML = '<div class="bFall">' + MP.art.pair('biscuit', ' width="54" height="42"') + '</div>';
        $.yeti.appendChild(biscuitBox);
      }
      return ready({ el: biscuitBox }).then(function () {
        biscuitBox.className = '';
        void biscuitBox.offsetWidth;
        biscuitBox.className = 'toss';
        return sleep(reduced ? 900 : 760);
      }).then(function () { if (MP.sound && MP.sound.crunch) MP.sound.crunch(); });
    }
    function biscuitSteps() {
      return [
        function () { return where === 'sit' ? swap('sitting', 300) : sitUp(); },
        function () { return sleep(250); },
        toss,
        function () { return sleep(1500); },                          // he has it
        sitDown,
        wag,
        function () { biscuitUntil = 0; return swap('resting', 0); }
      ].concat(rest(0.4, 1.2));
    }

    // ---- messages ----
    function applyHold() {
      if (!holdS) {
        msg = false;
        setPose('resting', 700);
        restart();
        return;
      }
      holdSince = now();
      setPose(holdS === 'watching' ? 'watching' : 'alert', holdS === 'watching' ? 700 : 200);
    }

    return {
      start: function () {
        swap('resting', 0);
        blinkLoop(); lifeLoop();
        // let the other paintings load quietly once the scene is up
        setTimeout(function () {
          var k;
          for (k in LIE) item(k);
          for (k in LIE_STRIP) item(k);
          for (k in UP_STRIP) item(k);
          for (k in UP) item(k);
          farItem('walk'); farItem('sit');
        }, 4000);
      },
      ambient: function (a, w, tn) {
        alt = a; weather = w;
        if (tn !== todNight) {
          todNight = tn;
          if (cur && (cur.key === 'asleep' || cur.key === 'asleep-lit')) swap(lyingPose('asleep'), 2500);
        }
        if (!started) {
          started = true;
          if (isNight()) { pose = 'asleep'; swap(lyingPose('asleep'), 0); }
          restart(isNight() ? ROUTINES.sleep() : null);
        }
        // a long wait with the cardinal at night: he dozes off
        if (msg && back && holdS === 'watching' && isNight() && pose === 'watching' && now() - holdSince > mins(10, 10)) setPose('asleep', 3000);
      },
      hold: function (s) {
        holdS = s;
        if (!msg) {
          msg = true; back = false;
          var p = stepP;
          cancel();
          stepP = p.then(function () { return comeBack(true); }).then(function () { back = true; applyHold(); });
        } else if (back) applyHold();
      },
      release: function () { holdS = null; if (back && msg) applyHold(); },
      state: function () { return msg ? (holdS || 'resting') : (where === 'lie' ? pose : where); },
      // for the pond's animals: he is walking along the porch; he is walking or out on the lawn
      walking: function () { return where === 'walking'; },
      away: function () { return where === 'walking' || where === 'off'; },
      debug: function (name) {
        if (!ROUTINES[name]) return 'unknown: ' + Object.keys(ROUTINES).join(', ');
        if (msg) return 'busy with a message';
        var p = stepP;
        cancel();
        stepP = p.then(function () {
          if (name === 'return' || name === 'far' || name === 'leftside') {  // start from away
            if (where !== 'off') { farHide(); X = OFF_X; where = 'off'; $.yWalk.style.transform = 'translateX(' + X + 'px)'; return swap(null, reduced ? 1200 : 400); }
            return;
          }
          return comeBack(false);
        }).then(function () {
          var away = name === 'patrol' || name === 'nightPatrol' || name === 'far' || name === 'return' || name === 'leftside';
          stayUntil = away ? 0 : now() + mins(5, 10);
          if (name === 'patrol') nextPatrol = 0;
          if (name === 'home') { nightOut = true; nextPatrol = now() + mins(20, 40); }   // called in: he stays a good while
          var steps = ROUTINES[name]();
          if (name === 'far') steps = steps.concat(function () { return walkBack(false); });
          restart(steps);
        });
        return name;
      },
      // a pat: 'pat', or why not ('away', 'busy' with a message, 'patting' already)
      pet: function () {
        if (msg) return 'busy';
        if (where === 'walking' || where === 'off') return 'away';
        if (now() < patUntil) return 'patting';
        patUntil = now() + 6000;
        stayUntil = Math.max(stayUntil, now() + mins(3, 6));
        var p = stepP;
        cancel();
        stepP = p.then(function () { return where === 'sit' ? null : comeBack(false); })
          .then(function () { restart(patSteps()); });
        return 'pat';
      },
      // a biscuit: he comes (hurrying, if he is away), sits up and it is tossed to him.
      // 'biscuit', or 'busy' with a message, or 'eating' the last one
      biscuit: function () {
        if (msg) return 'busy';
        if (now() < biscuitUntil) return 'eating';
        biscuitUntil = now() + 14000;
        var p = stepP;
        cancel();
        stepP = p.then(function () {
          return where === 'sit' ? null : comeBack(true);
        }).then(function () { restart(biscuitSteps()); });
        return 'biscuit';
      }
    };
  })();

  // ---------- the cardinal ----------
  // Paintings (perched, head tilt, asleep, with the letter in his beak) and strips (wing
  // beats with and without the letter, landing, a hop). He flies in on the wing strip,
  // facing the way he goes, and lands with the landing strip, whose last frame is the
  // perched painting itself, feet on the rail. He waits holding the letter; once she has
  // it he looks about and hops now and then. Waiting on at night he tucks his head in
  // and sets the letter down on the rail beside him.
  var bird = (function () {
    var STILL = { perched: 'cardinal-perched', tilt: 'cardinal-perched-tilt', asleep: 'cardinal-asleep', letter: 'cardinal-perched-letter' };
    var STRIP = { fly: 'cardinal-fly', 'fly-letter': 'cardinal-fly-letter', land: 'cardinal-land', 'land-letter': 'cardinal-land-letter', hop: 'cardinal-hop' };
    var items = {}, cur = null, anim = null, perched = false, hasLetter = false, dozing = false, waitSince = 0, idleT = null, idleTok = 0;
    function item(k) {
      if (items[k]) return items[k];
      var d = document.createElement('div'), it = { el: d }, b = G.bird;
      d.className = 'cItem';
      if (STILL[k]) {
        d.style.cssText = 'left:' + (-b.footX) + 'px;top:' + (-b.footY) + 'px;width:' + b.w + 'px;height:' + b.h + 'px';
        d.innerHTML = MP.art.pair(STILL[k], ' width="' + b.w + '" height="' + b.h + '"');
      } else {
        var S = MP.art.STRIPS[STRIP[k]], box = MP.art.stripEl(STRIP[k]);
        d.style.cssText = 'left:' + S.x + 'px;top:' + S.y + 'px';
        d.appendChild(box);
        it.strip = player(box, S);
      }
      $.cBird.appendChild(d);
      items[k] = it;
      return it;
    }
    function showB(k, f) {
      var it = item(k);
      if (it.strip && f != null) it.strip.show(f);
      if (cur && cur !== it) cur.el.classList.remove('on');
      it.el.classList.add('on');
      cur = it;
      return it;
    }
    function show(on) { css($.cardinal, 'opacity', on ? '1' : '0'); css($.cardinal, 'visibility', on ? 'visible' : 'hidden'); }
    function place(x, y, dir, rot) {
      $.cardinal.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + (rot || 0).toFixed(2) + 'deg) scale(' + dir + ',1)';
    }
    function railEnv(on) { css($.railEnvelope, 'opacity', on ? '1' : '0'); }
    function bez(p0, p1, p2, p3, t) {
      var u = 1 - t;
      return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
    }
    function fly(path, ms, ease, dir, done) {
      var token = anim = {};
      $.cBird.className = 'flying';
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
          var target = clamp(climb * 0.45, -14, 14) * (dir === 1 ? 1 : -1);
          rot += (target - rot) * 0.15;
        }
        px = x; py = y;
        var calm = Math.min(1, (1 - t) * 4);
        place(x, y, dir, rot * calm);
        if (t < 1) MP.nextFrame(step); else { anim = null; place(x, y, dir, 0); done(); }
      }
      MP.nextFrame(step);
    }
    var LAND_DY = -26; // the landing strip starts with his feet this far above the rail
    function perchX() { return G.bird.perchX; }
    function perchY() { return G.bird.perchY + (isDry() ? G.bird.dryDY : 0); }

    function stopIdle() {
      idleTok++;
      clearTimeout(idleT);
      if (cur && (cur === items.tilt || cur === items.hop) && perched) showB('perched');
    }
    function startIdle() {
      stopIdle();
      var t = idleTok;
      idleT = later(rand(5000, 14000), function () {
        if (t !== idleTok || !perched || hasLetter || reduced) return;
        if (Math.random() < 0.6) { // a tilt of the head
          showB('tilt');
          idleT = later(rand(1400, 3200), function () { if (t === idleTok) { showB('perched'); startIdle(); } });
        } else { // a hop on the spot
          showB('hop', 0);
          items.hop.strip.play({ from: 0, to: 2, fps: 10 }).then(function () {
            if (t === idleTok) { setTimeout(function () { if (t === idleTok) { showB('perched'); startIdle(); } }, 120); }
          });
        }
      });
    }
    function wake() {
      if (!dozing) return;
      dozing = false;
      railEnv(false);
      if (perched) showB(hasLetter ? 'letter' : 'perched');
    }
    return {
      // carry: true when he brings a letter in his beak
      flyIn: function (carry, done) {
        stopIdle(); wake(); railEnv(false);
        hasLetter = !!carry; perched = false;
        var k = carry ? 'fly-letter' : 'fly', lk = carry ? 'land-letter' : 'land';
        var y = perchY(), x = perchX();
        item(lk); item(carry ? 'letter' : 'perched'); // make sure the landing is loading
        showB(k, 0).strip.play({ loop: true, fps: 14 });
        fly([[2100, 110], [1760, -30], [x + 120, y - 260], [x, y + LAND_DY]], 3400, function (t) { return 1 - Math.pow(1 - t, 2.4); }, 1, function () {
          items[k].strip.stop();
          place(x, y, 1, 0);
          showB(lk, 0).strip.play({ fps: 9 }).then(function () {
            showB(carry ? 'letter' : 'perched');
            $.cBird.className = 'perched';
            perched = true; waitSince = now();
            if (!carry) startIdle();
            if (done) done();
          });
        });
      },
      setDown: function () { waitSince = now(); }, // he waits with the letter in his beak
      pickUp: function () { stopIdle(); wake(); railEnv(false); hasLetter = true; if (perched) showB('letter'); },
      clearRail: function () { // she has the letter
        wake(); railEnv(false);
        if (hasLetter && perched) { hasLetter = false; showB('perched'); startIdle(); }
        hasLetter = false;
      },
      flyOut: function (carry, done) {
        stopIdle(); wake(); railEnv(false);
        hasLetter = !!carry;
        var y = perchY(), x = perchX(), lk = carry ? 'land-letter' : 'land', k = carry ? 'fly-letter' : 'fly';
        perched = false;
        $.cBird.className = 'flying';
        place(x, y, -1, 0); // turns round on the rail, then lifts off
        showB(lk, 3).strip.play({ from: 3, to: 0, fps: 11 }).then(function () {
          showB(k, 0).strip.play({ loop: true, fps: 14 });
          fly([[x, y + LAND_DY], [x + 90, y - 186], [1700, 40], [2140, -160]], 2900, function (t) { return t * t * (1.6 - 0.6 * t); }, -1, function () {
            items[k].strip.stop();
            show(false);
            if (done) done();
          });
        });
      },
      // night: a cardinal still waiting with the letter dozes, the letter on the rail
      night: function (isNight) {
        if (perched && hasLetter && isNight && !dozing && now() - waitSince > mins(5, 5)) {
          dozing = true;
          showB('asleep');
          railEnv(true);
        } else if (dozing && !isNight) wake();
      },
      hide: function () { anim = null; perched = false; hasLetter = false; dozing = false; stopIdle(); railEnv(false); show(false); },
      isPerched: function () { return perched; },
      isHere: function () { return perched || !!anim; },   // on the rail, or flying in or out
      // the porch changed under him (snowy or dry rail): settle him on the new rail top
      reperch: function () { if (perched && !anim) place(perchX(), perchY(), 1, 0); },
      preload: function () { for (var k in STILL) item(k); for (k in STRIP) item(k); }
    };
  })();

  // ---------- Blue ----------
  // Blue, the family's small silver cat. She has two strips (MP.art.STRIPS, both the same
  // box): blue-walk, a six-frame stride, and blue-sit, five sitting poses (POSE below);
  // one is shown at a time in #bPose, cross-faded, and turned to face the way she goes.
  // She walks along the very front of the porch, in front of Yeti. A visit: in from
  // either side and across; half the time she stops beside the blanket, sits and looks at
  // the room for a while first. The first visit comes 10 to 35 seconds after the page
  // opens, then 2 to 7 minutes pass between visits.
  // treats() (a tap on her dish): treats drop into the dish; she comes in (or over, if
  // she is already here), sits at the dish and eats them one at a time, looks at the room
  // and goes. While treats are in the dish another tap does nothing.
  // MP.scene.blue.debug('visit' | 'sit' | 'pass' | 'treats', side) runs one now ('sit'
  // and 'pass': a visit with or without the stop; side 'left' or 'right': where from).
  var blue = (function () {
    var POSE = { side: 0, three: 1, front: 2 };   // frames of blue-sit
    var EAT = { dip: 0, eat: 1 };                  // frames of blue-eat: crouched, head up and head down
    var OFF_L = -180, OFF_R = 2100;      // out of the picture on either side
    var STRIDE = 165, WALK_FPS = 7;      // stage px a walk cycle (6 frames), so feet do not slide
    var SIT_X = [950, 1000];             // where she stops to sit: the near end of the blanket
    var EAT_X = 1012;                    // sitting here, facing right, her nose is over the dish
    var items = {}, cur = null, z = 1;
    var X = OFF_L, dir = 1, where = 'off';           // off / walk / sit
    var R = 0, stepP = Promise.resolve(), waits = [], nextT = null;
    var left = 0;                        // treats in the dish

    function item(k) {
      if (items[k]) return items[k];
      var name = k === 'walk' ? 'blue-walk' : k in EAT ? 'blue-eat' : 'blue-sit', d = document.createElement('div'), it = { key: k, el: d };
      var box = MP.art.stripEl(name);
      d.className = 'bItem';
      d.style.transformOrigin = MP.art.BLUE.footX + 'px 0';
      d.appendChild(box);
      it.strip = player(box, MP.art.STRIPS[name]);
      if (k in EAT) { d.style.left = MP.art.BLUE.eatDx + 'px'; it.strip.show(EAT[k]); }
      else if (k !== 'walk') it.strip.show(POSE[k]);
      $.bPose.appendChild(d);
      items[k] = it;
      return it;
    }
    function ready(it) {
      return Promise.race([loaded(it.el), new Promise(function (r) { setTimeout(r, 2500); })]);
    }
    function place() { $.bWalk.style.animation = 'none'; $.bWalk.style.transform = 'translateX(' + X + 'px)'; }
    function classes() {
      var sat = !!cur && cur.key !== 'walk';
      $.blue.classList.toggle('here', !!cur);
      $.blue.classList.toggle('sat', sat);
      $.bPose.classList.toggle('sitting', sat && cur.key !== 'dip' && cur.key !== 'eat');
    }
    // Show one pose (or the walk, or nothing), facing the way she faces now, fading it in
    // over the one before (ms). wait false: do not wait for the fade.
    function show(k, ms, wait) {
      var it = k ? item(k) : null;
      return (it ? ready(it) : Promise.resolve()).then(function () {
        if (it) it.el.style.transform = dir < 0 ? 'scaleX(-1)' : '';
        if (it === cur) return;
        var prev = cur;
        cur = it;
        if (it) {
          it.el.style.zIndex = ++z;
          it.el.style.transition = ms ? 'opacity ' + ms + 'ms ease' : 'none';
          void it.el.offsetWidth;
          it.el.classList.remove('out');
          it.el.classList.add('on');
        }
        if (prev) {
          if (ms) {
            // as with Yeti: the old pose goes in the second half of the fade
            prev.el.style.transition = 'opacity ' + (it ? ms / 2 : ms) + 'ms ease' + (it ? ' ' + ms / 2 + 'ms' : '');
            prev.el.classList.add('out');
            setTimeout(function () { if (cur !== prev) prev.el.classList.remove('on'); prev.el.classList.remove('out'); }, ms + 30);
          } else prev.el.classList.remove('on', 'out');
        }
        classes();
        if (ms && wait !== false) return new Promise(function (r) { setTimeout(r, ms); });
      });
    }

    // ---- waits and steps that a tap on the dish (or a debug call) can cut short ----
    function sleep(ms) {
      return new Promise(function (res) {
        var w = { res: res };
        w.t = later(ms, function () { waits = waits.filter(function (x) { return x !== w; }); res(); });
        waits.push(w);
      });
    }
    function cancel() {
      R++;
      var w = waits; waits = [];
      for (var i = 0; i < w.length; i++) { clearTimeout(w[i].t); w[i].res(); }
      stopMoves('blue');
      clearTimeout(nextT);
    }
    // run steps one after another while this is still what she is doing; a new run()
    // starts once the step under way has come to rest
    function run(steps) {
      var p = stepP;
      cancel();
      var id = R;
      p = p.then(function () { });
      steps.forEach(function (fn) {
        p = p.then(function () {
          if (id !== R) return;
          stepP = Promise.resolve(fn()).catch(function (e) { if (window.console) console.error(e); });
          return stepP;
        });
      });
      return p;
    }

    // ---- walking, turning, coming and going ----
    // She turns by way of the front-facing pose: stops, faces the room, goes the other way.
    function face(d) {
      if (d === dir || !cur || reduced) { dir = d; return Promise.resolve(); }
      return show('front', 240).then(function () { return sleep(450); }).then(function () { dir = d; });
    }
    function walkTo(x1) {
      if (Math.abs(x1 - X) < 2) return Promise.resolve();
      var id = R;
      return face(x1 > X ? 1 : -1).then(function () {
        if (id !== R) return;
        if (reduced) { X = x1; place(); return; }  // she does not walk: she is simply there
        var w = item('walk');
        return ready(w).then(function () {
          if (id !== R) return;
          where = 'walk';
          w.strip.play({ loop: true, fps: WALK_FPS });
          show('walk', cur ? 200 : 0, false);
          return moveX($.bWalk, X, x1, Math.abs(x1 - X) / (STRIDE * WALK_FPS / 6) * 1000, 'blue');
        }).then(function (x) {
          if (x == null) return;
          X = x;
          w.strip.stop();
        });
      });
    }
    function enter(from) {            // from 1: the left side, -1: the right
      X = from > 0 ? OFF_L : OFF_R;
      dir = from;
      where = 'walk';
      place();
      return show(null, 0);
    }
    function gone() {
      where = 'off';
      return show(null, reduced ? 0 : 200).then(function () { X = OFF_L; place(); plan(mins(2, 7)); });
    }
    function pose(k, ms, hold) {
      return function () { where = 'sit'; return show(k, ms).then(function () { return sleep(hold); }); };
    }
    // sitting: side-on as she stops, round to the room and back a few times, side-on again
    function sitSteps(ms) {
      var steps = [pose('side', 240, 350), pose('three', 280, rand(700, 1300))];
      while (ms > 0) {
        var look = Math.min(ms, rand(3500, 6000));
        steps.push(pose('front', 280, look));
        ms -= look;
        steps.push(pose('three', 280, ms > 0 ? rand(1500, 2500) : rand(600, 1000)));
      }
      steps.push(pose('side', 240, 300));
      return steps;
    }
    // sit: true always stops, false never, otherwise half the time
    function visitSteps(from, sit) {
      from = from || (Math.random() < 0.5 ? 1 : -1);
      if (sit == null) sit = Math.random() < 0.5;
      var steps = [function () { return where === 'off' ? null : show(null, 300); }, function () { return enter(from); }];
      if (sit || reduced) {
        steps.push(function () { return walkTo(rand(SIT_X[0], SIT_X[1])); });
        steps = steps.concat(sitSteps(rand(8000, 24000) / Math.min(FAST, 3)));
      }
      steps.push(function () { return walkTo(from > 0 ? OFF_R : OFF_L); }, gone);
      return steps;
    }
    // the next visit, unless she is busy, a panel is open or a note is waiting to be opened
    function plan(ms) {
      clearTimeout(nextT);
      nextT = later(ms, function () {
        var bar = document.getElementById('noteBar');
        if (where !== 'off' || left || stage.classList.contains('panel-open') || (bar && !bar.classList.contains('hidden'))) plan(20000);
        else run(visitSteps());
      });
    }

    // ---- treats ----
    function treatEls() { return $.treats ? $.treats.children : []; }
    function clearTreats() {
      var t = treatEls();
      for (var i = 0; i < t.length; i++) t[i].className = 'treat';
      left = 0;
    }
    function drop() {
      var t = treatEls();
      for (var i = 0; i < t.length; i++) { t[i].className = 'treat'; void t[i].offsetWidth; t[i].className = 'treat in'; }
      left = t.length;
      if (MP.sound && MP.sound.treats) MP.sound.treats();
    }
    function eatOne(i) {
      return [
        function () { return show('eat', 200).then(function () { return sleep(rand(380, 520)); }); },
        function () { var t = treatEls()[i]; if (t) t.className = 'treat gone'; left--; return sleep(260); },
        function () { return show('dip', 200).then(function () { return sleep(rand(520, 820)); }); }   // head up a little while she chews
      ];
    }
    function treatSteps() {
      var n = treatEls().length, steps = [
        function () { return sleep(where === 'off' ? 1500 : 900); },   // they land; she hears them
        function () { if (where === 'off') return enter(Math.random() < 0.5 ? 1 : -1); },
        function () { return walkTo(EAT_X); },
        function () {                                                  // the dish is on her right
          var turned = dir < 0;
          return face(1).then(function () { if (turned) return pose('three', 260, 350)(); });
        },
        pose('side', 240, 500),
        pose('dip', 220, 450)                                          // a look, a sniff
      ];
      for (var i = 0; i < n; i++) steps = steps.concat(eatOne(i));
      // done: she sits up, looks at the room for a few seconds, and goes off either way
      // (to the left straight from facing the room, which is how she turns)
      steps.push(function () { left = 0; },
        pose('side', 260, 700), pose('three', 280, 800), pose('front', 280, rand(3500, 5000)),
        function () {
          if (Math.random() < 0.5) return walkTo(OFF_L);
          return pose('three', 280, 500)().then(pose('side', 240, 250)).then(function () { return walkTo(OFF_R); });
        }, gone);
      return steps;
    }
    function treats() {
      if (left) return false;         // still some in the dish
      drop();
      run(treatSteps());
      return true;
    }

    return {
      start: function () {
        place();
        plan(rand(10, 35) * 1000 / FAST);
        // her strips load quietly once the scene is up
        setTimeout(function () { item('walk'); for (var k in POSE) item(k); }, 5000);
      },
      treats: treats,
      state: function () { return { where: where, x: Math.round(X), facing: dir, pose: cur ? cur.key : null, treats: left }; },
      debug: function (name, side) {
        var from = side === 'left' ? 1 : side === 'right' ? -1 : 0;
        if (name === 'treats') return treats() ? name : 'treats are still in the dish';
        if (name !== 'visit' && name !== 'sit' && name !== 'pass') return 'unknown: visit, sit, pass, treats';
        clearTreats();
        run(visitSteps(from, name === 'visit' ? null : name === 'sit'));
        return name;
      }
    };
  })();

  // ---------- the pond's animals ----------
  // Small things to notice behind the porch, which come and go on their own: ducks and
  // geese on the pond (or walking on the lawn by the shore), the hen by her coop, deer on
  // the lawn, the heron at the water's edge, two juncos on the porch rail, and now and
  // then a leaf falling from the autumn branch. All of them keep to the right of the
  // dock, where Yeti on his blanket does not hide the view. They are far off and small
  // (stored at the size they are shown at, MP.art.POND), and each stands only where it
  // can in the season's view (MP.art.VIEWS: swim, bank, heron, hen): swimmers on open
  // water and never on the ice, walkers on grass or snow and never on the pond.
  // What comes when (fits, weight):
  //   ducks, geese  swim when the pond is open (not in the winter view), a quarter of
  //                 the time walk up onto the lawn instead (by day); in winter they only
  //                 walk, on the snow. Geese come more in spring and autumn.
  //   hen           by day, out of the coop and back; not in the winter view or in snow
  //   deer          mostly at dawn and dusk, rarely by day or at night; they stand a
  //                 while and are gone (one painting: a doe grazing and a buck watching)
  //   heron         spring, summer and autumn views, quite still, a ring on the water
  //                 at its feet now and then
  //   juncos        on the rail in the winter, thaw and late-fall views and in snow, by
  //                 day; they flit off when Yeti walks along the porch or the cardinal comes
  //   leaf          in the autumn view, one painted leaf down from the branch
  //   woodsman      the wild yeti (not the dog): a small dark shape in the far woods,
  //                 rare at night and rarer by day, never in mist; drawn, not painted
  // Nothing comes in rain or a storm, and at night almost nothing (the deer, rarely).
  // While Yeti is out on the lawn the hen, the deer, the heron and the walkers stay away,
  // and the deer and the walkers (who share one stretch of lawn, one kind at a time) and
  // the heron also while the cardinal sits on the rail in front of them. A new one
  // comes 1 to 3 minutes after the last check, and only while fewer than two kinds are
  // out (a second one only now and then). ?fast=1 divides those waits by 30.
  // They move by CSS transitions on transform (a glide to a new place) rather than
  // moveX: their paths are different every time, and moveX keeps a keyframes rule for
  // every path it has ever played. With reduced motion they do not travel or change
  // pose: they are simply there for a while, fading in and out.
  // MP.scene.animals: list(), show(kind) (debug(kind) is the same), quiet(bool), state().
  var animals = (function () {
    var KINDS = ['ducks', 'geese', 'hen', 'deer', 'heron', 'juncos', 'leaf', 'woodsman'];
    var P, view = null, weather = 'clear', alt = 30, started = false;
    var out = {}, quiet = false, nextT = null, holdUntil = 0, lastKey = '', today = null;

    function V() { return MP.art.VIEWS[view] || MP.art.VIEWS.winter; }
    function secs(a, b) { return rand(a, b) * 1000 / Math.min(FAST, 3); }  // how long they stay
    function int(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

    // ---- what fits the view, the weather and the hour ----
    // how: 'swim' or 'walk' for ducks and geese, 'only' for the others
    function fits(kind, how) {
      var day = alt > 1, snowing = weather === 'snow';
      if (kind === 'flock') return !!view && alt > -2 && weather !== 'storm';   // out all day, rain or shine
      // the chickens: out by day on open ground; they keep in for rain, falling snow and snow cover
      // night: hens up in the trees behind the coop, the ducks and geese asleep by the pond
      if (kind === 'roost') return !!view && alt <= -2 && weather !== 'storm';
      if (kind === 'chickens') return !!view && day && weather !== 'rain' && weather !== 'storm' && !snowing && view !== 'winter';
      if (!view || weather === 'rain' || weather === 'storm') return false;
      if (how === 'swim') return !!V().swim;
      if (how === 'walk') return day && !yeti.away() && !bird.isHere();
      if (kind === 'hen') return day && !snowing && view !== 'winter' && !yeti.away();
      if (kind === 'deer') return !yeti.away() && !bird.isHere();
      if (kind === 'heron') return !snowing && !!V().heron && !yeti.away() && !bird.isHere();
      if (kind === 'juncos') return alt > -1 && (snowing || view === 'winter' || view === 'frozen' || view === 'thaw' || view === 'late-fall') && !yeti.walking() && !bird.isHere();
      if (kind === 'leaf') return view === 'autumn' && !snowing && !reduced;
      if (kind === 'woodsman') return false;   // taken out 2026-12-23: the dark shape in the woods was frightening
      if (kind === 'feeder') return day && !!$.feederLife && !!todayBird();
      return false;
    }
    // the ways a kind can come now, the usual one first
    function ways(kind) {
      var w = kind === 'ducks' || kind === 'geese' ? ['swim', 'walk'] : kind === 'feeder' || kind === 'flock' || kind === 'chickens' || kind === 'roost' || KINDS.indexOf(kind) >= 0 ? ['only'] : [];
      return w.filter(function (h) { return fits(kind, h); });
    }
    // how readily each comes by itself
    function weight(kind) {
      var dusk = alt > -6 && alt < 8;
      if (kind === 'woodsman') return alt <= -6 ? 0.5 : 0.04;   // a rare sight, and by day rarer still
      if (alt <= -6) return kind === 'deer' && (weather === 'clear' || weather === 'partly') ? 1 : 0;
      // the family's own ducks and geese are the flock (below), out all day: no others
      // turn up by themselves (they still come when asked for, by a play button)
      if (kind === 'ducks' || kind === 'geese' || kind === 'hen') return 0;   // the hen: see the chickens
      if (kind === 'hen') return 2;
      if (kind === 'deer') return dusk ? 4 : 0.3;
      if (kind === 'heron') return dusk || weather === 'mist' ? 2.5 : 1.5;
      if (kind === 'juncos') return view === 'winter' || weather === 'snow' ? 3 : 1.5;
      return 2; // leaf
    }

    // ---- one animal on its layer ----
    // .an fades (opacity); .anGo inside is the point under its feet, moved by at() and
    // go(); .anFlip turns it to face the other way; .anBox holds the strip or painting,
    // hung from the foot point at scale s. Nearer ones (lower on the screen) lie on top.
    function mover(layer, name, s) {
      var base = name.replace(/-\d$/, ''), S = MP.art.STRIPS[name], st = P.still[base];
      // every chicken colour stands on the same point as the black hen
      var F = P.foot[base] || P.foot[base.replace(/^(hen(big)?)-.*$/, '$1')] || MP.art.FEEDER.foot;      // the feeder's birds all stand on one point
      var el = document.createElement('div'), go = document.createElement('div'), fl = document.createElement('div'), bx = document.createElement('div');
      var m = { el: el, flip: fl, x: 0, y: 0, dir: 1, s: s, name: name };
      el.className = 'an'; go.className = 'anGo'; fl.className = 'anFlip'; bx.className = 'anBox';
      bx.style.cssText = 'left:' + (-F[0] * s).toFixed(1) + 'px;top:' + (-F[1] * s).toFixed(1) + 'px;transform:scale(' + s.toFixed(3) + ')';
      if (S) {
        var box = MP.art.stripEl(name);
        bx.appendChild(box);
        m.strip = player(box, S);
      } else if (base === 'woodsman') bx.innerHTML = MP.art.WOODSMAN;   // drawn, not painted
      else bx.innerHTML = MP.art.pair(name, ' width="' + st[0] + '" height="' + st[1] + '"');
      fl.appendChild(bx); go.appendChild(fl); el.appendChild(go); layer.appendChild(el);
      function put(x, y) {
        m.x = x; m.y = y;
        go.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        el.style.zIndex = Math.round(y);
      }
      m.at = function (x, y) { go.style.transition = 'none'; put(x, y); };
      // glide there in ms (returns the time it takes; with reduced motion it is simply there)
      m.go = function (x, y, ms, ease) {
        if (reduced || ms <= 0) { m.at(x, y); return 0; }
        void go.offsetWidth;
        go.style.transition = 'transform ' + Math.round(ms) + 'ms ' + (ease || 'linear');
        put(x, y);
        return ms;
      };
      m.face = function (d) { m.dir = d; fl.style.transform = d < 0 ? 'scaleX(-1)' : ''; };
      m.on = function (ms) { el.style.transitionDuration = ms + 'ms'; void el.offsetWidth; el.classList.add('on'); };
      m.off = function (ms) { el.style.transitionDuration = ms + 'ms'; el.classList.remove('on'); };
      m.remove = function () { if (el.parentNode) el.parentNode.removeChild(el); };
      return m;
    }
    function ready(ms) {
      var list = ms.map(function (m) { return loaded(m.el); });
      return Promise.race([Promise.all(list), new Promise(function (r) { setTimeout(r, 2500); })]);
    }

    // ---- a visit: one kind out, with its animals and waits that can be cut short ----
    function visit(kind, how) {
      var v = { kind: kind, how: how, live: true, ms: [], waits: [] };
      v.sleep = function (ms) {
        return new Promise(function (res) {
          if (!v.live) { res(); return; }
          var w = { res: res };
          w.t = later(ms, function () { v.waits = v.waits.filter(function (x) { return x !== w; }); res(); });
          v.waits.push(w);
        });
      };
      v.add = function (layer, name, s) { var m = mover(layer, name, s == null ? 1 : s); v.ms.push(m); return m; };
      return v;
    }
    function drop(v) {
      v.live = false;
      for (var i = 0; i < v.ms.length; i++) v.ms[i].remove();
      v.ms = [];
      if (out[v.kind] === v) delete out[v.kind];
    }
    // it goes now: fades where it is (the juncos flit off) and is taken away
    function leave(kind, ms) {
      var v = out[kind];
      if (!v || !v.live) return;
      v.live = false;
      var w = v.waits; v.waits = [];
      for (var i = 0; i < w.length; i++) { clearTimeout(w[i].t); w[i].res(); }
      if (v.flee) ms = v.flee();
      else for (i = 0; i < v.ms.length; i++) v.ms[i].off(ms);
      setTimeout(function () { drop(v); }, ms + 120);
    }

    // a ring spreading on the water at (x, y), under whoever made it
    function ring(v, x, y, s) {
      if (reduced || !v.live) return;
      var m = v.add($.pondLife, 'ripples', s);
      m.at(x, y);
      m.el.style.zIndex = Math.round(y) - 1;
      m.strip.show(0);
      m.on(400);
      m.strip.play({ from: 0, to: 3, fps: 2.2 }).then(function () {
        m.off(1300);
        setTimeout(function () { m.remove(); v.ms = v.ms.filter(function (x) { return x !== m; }); }, 1500);
      });
    }

    // ---- swimming ----
    // Two to four ducks (two or three geese) in a loose line on the open water: they
    // drift in, stop and dabble, drift on and are gone. Further out they are a little
    // smaller. Ducks and geese out together keep to different lines, one nearer.
    function depth(y) { return clamp(0.58 + (y - 600) * 0.0045, 0.55, 1); }
    async function swim(v) {
      var z = V().swim, ducks = v.kind === 'ducks', n = ducks ? int(2, 4) : int(2, 3);
      var other = out[ducks ? 'geese' : 'ducks'], x0 = z[0], x1 = z[1], y = rand(z[2] + 6, z[3]);
      if (other && other.laneY != null) y = other.laneY > (z[2] + z[3]) / 2 ? rand(z[2], z[2] + 8) : rand(z[3] - 8, z[3]);
      var k = depth(y), gap = (ducks ? 31 : 46) * k, dir = Math.random() < 0.5 ? 1 : -1;
      while (n > 1 && x1 - x0 - (n - 1) * gap < 70) n--;
      var len = (n - 1) * gap, room = x1 - x0 - len, T = Math.min(room, rand(170, 300));
      var lead = dir > 0 ? x0 + len + rand(0, room - T) : x1 - len - rand(0, room - T);
      var speed = (ducks ? 10 : 11) * k, birds = [], i;
      v.laneY = y;
      for (i = 0; i < n; i++) {
        var by = i ? clamp(y + rand(-7, 7), z[2], z[3]) : y, m = v.add($.pondLife, v.kind + '-swim', depth(by));
        // with reduced motion they are simply in the middle of their way
        m.at(lead - dir * i * gap + (i ? rand(-4, 4) : 0) + (reduced ? dir * T / 2 : 0), by);
        m.face(dir);
        m.strip.show(0);
        birds.push(m);
      }
      function glide(d) {
        var ms = d / speed * 1000;
        for (var j = 0; j < birds.length; j++) birds[j].go(birds[j].x + dir * d, birds[j].y, ms);
        return v.sleep(reduced ? 0 : ms);
      }
      await ready(birds);
      if (!v.live) return;
      for (i = 0; i < n; i++) birds[i].on(2600);
      var T1 = T * rand(0.4, 0.6);
      await glide(T1);
      await dabble(v, birds, secs(9, 20));
      await glide(T - T1);
      await dabble(v, birds, secs(6, 15));
      if (!v.live) return;
      for (i = 0; i < n; i++) birds[i].off(3000);
      await v.sleep(3100);
    }
    // while they are stopped: one of them dabbles, or lifts its head
    async function dabble(v, birds, ms) {
      if (reduced) { await v.sleep(ms); return; }
      var end = now() + ms;
      await v.sleep(rand(600, 1800));
      while (v.live && now() < end) {
        var m = birds[int(0, birds.length - 1)];
        if (Math.random() < 0.65) {
          await m.strip.play({ from: 0, to: 2, fps: 3 });
          if (v.live && Math.random() < 0.6) ring(v, m.x + m.dir * 10 * m.s, m.y + 1, 0.55 * m.s);
          await v.sleep(rand(900, 2200));
          if (!v.live) return;
          await m.strip.play({ from: 2, to: 0, fps: 3 });
        } else {
          m.strip.show(3);
          await v.sleep(rand(1500, 3500));
          if (!v.live) return;
          m.strip.show(0);
        }
        await v.sleep(rand(1200, 3500));
      }
    }

    // ---- walking on the lawn ----
    // walk to (x, y) at a steady pace, stepping through frames a..b of the strip; fade
    // true: it fades away over the last of the way
    async function stroll(v, m, x, y, speed, a, b, fps, fade) {
      var d = Math.sqrt((x - m.x) * (x - m.x) + (y - m.y) * (y - m.y));
      if (reduced || d < 1) { m.at(x, y); return; }
      if (Math.abs(x - m.x) > 2) m.face(x > m.x ? 1 : -1);
      m.strip.play({ loop: true, from: a, to: b, fps: fps });
      var ms = m.go(x, y, d / speed * 1000);
      if (fade) {
        await v.sleep(Math.max(0, ms - 1400));
        if (v.live) m.off(1400);
        await v.sleep(Math.min(ms, 1400));
      } else await v.sleep(ms);
      if (v.live) m.strip.stop(a);
    }
    // Two or three ducks (two geese) come up from the bank one after another, graze on
    // the lawn, and go back down to the water's edge.
    async function walk(v) {
      var vw = V(), g = P.graze, ducks = v.kind === 'ducks', n = ducks ? int(2, 3) : 2;
      var speed = ducks ? 13 : 15, gap = ducks ? 36 : 52, tx = rand(g[0] + (n - 1) * gap, g[1]), birds = [], i;
      for (i = 0; i < n; i++) {
        var m = v.add($.pondLife, v.kind, 1);
        m.tx = tx - i * gap + rand(-6, 6); m.ty = g[2] - (i % 2) * 6 + rand(-2, 2);
        if (reduced) m.at(m.tx, m.ty); else m.at(vw.bank[0] + rand(-8, 8), vw.bank[1]);
        m.face(Math.random() < 0.5 ? 1 : -1);
        m.strip.show(0);
        birds.push(m);
      }
      await ready(birds);
      if (!v.live) return;
      var stay = secs(30, 70);
      await Promise.all(birds.map(async function (m, i) {
        await v.sleep(i * 2600);
        if (!v.live) return;
        m.on(1400);
        await stroll(v, m, m.tx, m.ty, speed, 0, 1, 4);
        var end = now() + stay;
        while (v.live && now() < end) {
          var r = Math.random();
          if (r < 0.55 && !reduced) {          // head down to the grass, and lower, and up
            m.strip.show(2);
            await v.sleep(rand(400, 900));
            if (v.live) await m.strip.play({ from: 2, to: 3, fps: 2 });
            await v.sleep(rand(1200, 3000));
            if (!v.live) return;
            m.strip.show(2);
            await v.sleep(rand(300, 700));
            if (v.live) m.strip.show(0);
          } else if (r < 0.85) {               // a few steps along the lawn
            await stroll(v, m, clamp(m.x + rand(-42, 42), g[0], g[1]), clamp(m.y + rand(-3, 3), g[2] - 8, g[2] + 4), speed, 0, 1, 4);
          }
          await v.sleep(rand(900, 3200));
        }
        await v.sleep(i * 1800);
        if (!v.live) return;
        if (reduced) { m.off(1400); await v.sleep(1500); return; }
        await stroll(v, m, vw.bank[0] + rand(-8, 8), vw.bank[1], speed, 0, 1, 4, true);
      }));
    }

    // ---- the flock ----
    // The family's own birds: 20 ducks and 4 geese, out all day at the edge of the pond
    // or on it. Mostly one mixed flock; now and then it parts into two or three mixed
    // groups (the geese tend to keep together), some afloat and some on the bank, and
    // every few minutes they sort themselves anew. When the pond is iced over they all
    // keep to the bank. Each bird has its small life: afloat it dabbles, looks up or
    // drifts a little; ashore it grazes or takes a few steps. They move in small steps
    // (a steps() glide, four or five a second) so the picture frame is not made to
    // redraw sixty times a second all day. A bird that changes between water and land
    // walks or swims to the water's edge and goes on from there (the swimming and the
    // walking paintings are separate strips, so one fades into the other at the edge).
    // A walk in hops: every so often the bird is simply put a little further on (and shown
    // its next walking frame). Nothing moves between hops, so the page is not animating:
    // a glide, even a stepped one, keeps the frame redrawing sixty times a second for as
    // long as it lasts, and with fifty birds out one of them is nearly always walking
    // (measured on the frame 2026-12-22: 55% of a core and 71 C with glides).
    async function hop(v, m, x, y, speed, frames, every) {
      var x0 = m.x, y0 = m.y, d = Math.sqrt((x - x0) * (x - x0) + (y - y0) * (y - y0));
      if (reduced || d < 1) { m.at(x, y); return; }
      if (Math.abs(x - x0) > 2) m.face(x > x0 ? 1 : -1);
      var n = Math.max(1, Math.round(d / speed * 1000 / every));
      for (var i = 1; i <= n; i++) {
        await v.sleep(every);
        if (!v.live) return;
        m.at(x0 + (x - x0) * i / n, y0 + (y - y0) * i / n);
        if (frames) m.strip.show(frames[i % frames.length]);
      }
      if (frames) m.strip.show(frames[0]);
    }
    var FLOCK = { ducks: 20, geese: 4 };
    var FLOCK_S = 0.6;      // shown smaller than they are stored: at full size they looked too big for the far lawn
    async function flock(v) {
      var vw = V(), g = P.graze, birds = [], i;
      var land = { x0: 1170, x1: 1430, y0: vw.bank[1] + 4, y1: Math.max(vw.bank[1] + 12, Math.min(g[2], vw.bank[1] + 34)) };
      var water = vw.swim ? { x0: vw.swim[0] + 20, x1: vw.swim[1] - 20, y0: vw.swim[2] + 4, y1: vw.swim[3] } : null;
      function zone(medium) { return medium === 'water' ? water : land; }
      function put(b, medium, x, y) {
        var m = v.add($.pondLife, b.kind + (medium === 'water' ? '-swim' : ''), FLOCK_S * (medium === 'water' ? depth(y) : 1));
        m.at(x, y);
        m.face(Math.random() < 0.5 ? 1 : -1);
        m.strip.show(0);
        b.m = m; b.medium = medium;
        return m;
      }
      // one to three groups, each afloat or ashore, and which bird is in which
      function arrange() {
        var r = Math.random(), k = r < 0.55 ? 1 : r < 0.85 ? 2 : 3, groups = [], j, t;
        for (j = 0; j < k; j++) {
          var medium = water && Math.random() < 0.6 ? 'water' : 'land', z = zone(medium), c = null;
          for (t = 0; t < 12; t++) {                 // groups in the same place keep apart
            c = { x: rand(z.x0 + 50, z.x1 - 50), y: rand(z.y0 + 6, z.y1 - 4) };
            if (groups.every(function (o) { return o.medium !== medium || Math.abs(o.c.x - c.x) > 110; })) break;
          }
          groups.push({ medium: medium, c: c, n: 0 });
        }
        var home = int(0, k - 1);                    // where the geese mostly are
        for (j = 0; j < birds.length; j++) {
          var gi = birds[j].kind === 'geese' ? (Math.random() < 0.8 ? home : int(0, k - 1)) : int(0, k - 1);
          birds[j].group = groups[gi]; groups[gi].n++;
        }
        return groups;
      }
      function spot(b) {
        var gr = b.group, z = zone(gr.medium), w = (gr.medium === 'water' ? 18 : 12) + gr.n * (gr.medium === 'water' ? 4.2 : 3.2), h = gr.medium === 'water' ? 13 : 11;
        return [clamp(gr.c.x + rand(-w, w), z.x0, z.x1), clamp(gr.c.y + rand(-h, h), z.y0, z.y1)];
      }
      // a stepped glide to (x, y): walking frames ashore, afloat as it is
      async function move(b, x, y) {
        var wet = b.medium === 'water', speed = (b.kind === 'ducks' ? 8 : 9.5) * (wet ? 0.85 : 1);
        if (wet) b.m.strip.show(0);
        await hop(v, b.m, x, y, speed, wet ? null : [0, 1], wet ? 300 : 260);
      }
      async function travel(b, medium, x, y) {
        if (b.medium !== medium && water) {
          var cx = clamp((b.m.x + x) / 2 + rand(-25, 25), Math.max(land.x0, water.x0), Math.min(land.x1, water.x1));
          var from = b.medium === 'water' ? [cx, water.y1] : [cx, land.y0], to = medium === 'water' ? [cx, water.y1] : [cx, land.y0];
          if (!reduced) await move(b, from[0], from[1]);
          if (!v.live) return;
          var old = b.m, dir = old.dir;
          old.off(700);
          setTimeout(function () { old.remove(); v.ms = v.ms.filter(function (q) { return q !== old; }); }, 900);
          put(b, medium, to[0], to[1]).face(dir);
          b.m.on(700);
          await v.sleep(500);
          if (!v.live) return;
        }
        await move(b, x, y);
      }
      async function regroup() {
        arrange();
        await Promise.all(birds.map(async function (b, j) {
          await v.sleep(j * rand(200, 700));
          if (!v.live) return;
          while (b.busy && v.live) await v.sleep(400);
          b.busy = true;
          var p = spot(b);
          await travel(b, b.group.medium, p[0], p[1]);
          b.busy = false;
        }));
      }
      // one bird's small moment
      async function moment(b) {
        var m = b.m, r = Math.random(), z = zone(b.medium);
        b.busy = true;
        if (b.medium === 'water') {
          if (r < 0.5) {
            m.strip.show(1); await v.sleep(320);
            if (!v.live) return;
            m.strip.show(2);
            await v.sleep(rand(900, 2400));
            if (!v.live) return;
            m.strip.show(1); await v.sleep(320);
            if (v.live) m.strip.show(0);
          } else if (r < 0.68) { m.strip.show(3); await v.sleep(rand(1500, 3500)); if (v.live) m.strip.show(0); }
          else if (r < 0.88) await move(b, clamp(m.x + rand(-24, 24), z.x0, z.x1), clamp(m.y + rand(-4, 4), z.y0, z.y1));
          else m.face(-m.dir);
        } else {
          if (r < 0.5) {
            m.strip.show(2);
            await v.sleep(rand(400, 900));
            if (v.live && Math.random() < 0.6) m.strip.show(3);
            await v.sleep(rand(1200, 3200));
            if (v.live) m.strip.show(0);
          } else if (r < 0.78) await move(b, clamp(m.x + rand(-28, 28), z.x0, z.x1), clamp(m.y + rand(-4, 4), z.y0, z.y1));
          else m.face(-m.dir);
        }
        b.busy = false;
      }
      for (var kind in FLOCK) for (i = 0; i < FLOCK[kind]; i++) birds.push({ kind: kind, busy: false });
      arrange();
      for (i = 0; i < birds.length; i++) { var p0 = spot(birds[i]); put(birds[i], birds[i].group.medium, p0[0], p0[1]); }
      await ready(birds.map(function (b) { return b.m; }));
      if (!v.live) return;
      for (i = 0; i < birds.length; i++) birds[i].m.on(2500);
      var next = now() + mins(4, 9);
      while (v.live) {
        await v.sleep(rand(1100, 2800) / Math.min(FAST, 3));
        if (!v.live) return;
        if (reduced) continue;
        if (now() > next) { await regroup(); next = now() + mins(4, 9); continue; }
        var b = birds[int(0, birds.length - 1)];
        if (!b.busy) moment(b).catch(function () { b.busy = false; });
      }
    }
    // ---- the chickens ----
    // The family's chickens (MP.art.POND.chickens says how many of each colour) are never
    // in a clump: they are all over the lawn in ones and twos, each pecking about its own
    // patch and now and then setting off for another. One small band of four or five
    // wanders about together. Most are out on the lawn above the rail; a few are on the
    // near lawn, seen between the balusters, and every so often one comes up onto the
    // porch for a look round. They move in hops (see hop), to keep the picture frame cool.
    var CHICKEN_PX = 18.6;      // how tall a chicken is out on the lawn
    async function chickens(v) {
      var vw = V(), S = MP.art.STRIPS, mix = P.chickens, kinds = [], birds = [], i, j;
      for (i = 0; i < mix.length; i++) for (j = 0; j < mix[i][1]; j++) kinds.push(S[mix[i][0]] ? mix[i][0] : 'hen');
      kinds.sort(function () { return Math.random() - 0.5; });
      var far = { x0: 905, x1: 1885, y0: vw.hen - 8, y1: 744 };            // above the rail, clear of the water
      var near = { x0: 1050, x1: 1825, y0: 815, y1: 945 };                 // between the balusters
      function big(kind) { var b = kind.replace(/^hen/, 'henbig'); return S[b] ? b : 'henbig'; }
      function px(y) { return y < 780 ? CHICKEN_PX : CHICKEN_PX * (1 + (y - vw.hen) / 150); }   // nearer is bigger
      function make(b, x, y) {
        var nearBy = y >= 780, name = nearBy ? big(b.kind) : b.kind;
        var m = v.add($.pondLife, name, px(y) / S[name].fh * rand(0.94, 1.06));
        m.at(x, y);
        m.face(Math.random() < 0.5 ? 1 : -1);
        m.strip.show(Math.random() < 0.3 ? 3 : 0);
        b.m = m; b.z = nearBy ? near : far;
        return m;
      }
      async function walk(b, x, y, m) {
        m = m || b.m;
        await hop(v, m, x, y, 8 * m.s * S[m.name].fh / CHICKEN_PX, [0, 1, 2], 240);
      }
      async function peck(m) {                       // head down, a few pecks, up again
        m.strip.show(3); await v.sleep(170);
        if (!v.live) return;
        m.strip.show(4); await v.sleep(170);
        for (var k = int(1, 4); k > 0 && v.live; k--) {
          m.strip.show(5);
          await v.sleep(rand(250, 600));
          if (!v.live) return;
          m.strip.show(4);
          await v.sleep(160);
        }
        if (v.live) { m.strip.show(3); await v.sleep(220); }
        if (v.live) m.strip.show(0);
      }
      function patch(b) {                            // where it is pecking about: its own patch, or the band's
        var h = b.band || b.home, w = b.band ? 26 : 38, z = b.z;
        return [clamp(h.x + rand(-w, w), z.x0, z.x1), clamp(h.y + rand(-7, 7), z.y0, z.y1)];
      }
      async function moment(b) {
        var m = b.m, r = Math.random(), z = b.z, p;
        b.busy = true;
        if (b.band && Math.abs(m.x - b.band.x) > 60) { p = patch(b); await walk(b, p[0], p[1]); }       // catch the band up
        else if (r < 0.5) await peck(m);
        else if (r < 0.84) { p = patch(b); await walk(b, clamp(p[0], m.x - 36, m.x + 36), p[1]); }
        else if (r < 0.9 && !b.band) {               // off to another part of the lawn
          b.home = { x: clamp(b.home.x + rand(-1, 1) * rand(90, 260), z.x0, z.x1), y: rand(z.y0, z.y1) };
          await walk(b, b.home.x, b.home.y);
        } else m.face(-m.dir);
        b.busy = false;
      }
      // one of them up on the porch: up over the front edge onto the open boards by Blue's dish
      // (the good-news card covers the floor to the right), a look round, and off the way she came
      async function porchVisit() {
        if (!$.railLife || reduced) return;
        var name = big(kinds[int(0, kinds.length - 1)]), m = v.add($.railLife, name, 0.74 * rand(0.95, 1.05));
        var y = rand(1040, 1058), x = rand(1060, 1225), door = rand(1150, 1225);
        m.at(door, 1200); m.face(x < door ? -1 : 1); m.strip.show(0);
        await ready([m]);
        if (!v.live) return;
        m.on(300);
        await hop(v, m, x, y, 42, [0, 1, 2], 240);
        for (var k = int(3, 6); k > 0 && v.live; k--) {
          await v.sleep(rand(700, 2200));
          if (!v.live) return;
          if (Math.random() < 0.6) await peck(m);
          else { x = clamp(x + rand(-90, 90), 1050, 1232); await hop(v, m, x, y, 42, [0, 1, 2], 240); }
        }
        if (!v.live) return;
        await v.sleep(rand(600, 1500));
        await hop(v, m, door, 1200, 42, [0, 1, 2], 240);
        m.off(300);
        setTimeout(function () { m.remove(); v.ms = v.ms.filter(function (q) { return q !== m; }); }, 500);
      }
      // the band of four or five, and where it is now; then everyone else in ones and twos
      var band = { x: rand(far.x0 + 120, far.x1 - 120), y: rand(far.y0, far.y1) }, nBand = int(4, 5), nNear = 5, last = null;
      for (i = 0; i < kinds.length; i++) {
        var b = { kind: kinds[i], busy: false }, z = i < nBand ? far : i < nBand + nNear ? near : far;
        if (i < nBand) b.band = band;
        else if (last && last.z === z && Math.random() < 0.3) { b.home = { x: last.home.x + rand(-24, 24), y: last.home.y }; }   // a pair
        else b.home = { x: z.x0 + (z.x1 - z.x0) * ((i * 0.618034) % 1), y: rand(z.y0, z.y1) };      // spread along the lawn
        b.z = z;
        var p0 = patch(b);
        make(b, p0[0], p0[1]);
        if (b.home) last = b;
        birds.push(b);
      }
      await ready(birds.map(function (q) { return q.m; }));
      if (!v.live) return;
      for (i = 0; i < birds.length; i++) birds[i].m.on(2500);
      var bandAt = now() + rand(40, 100) * 1000, porchAt = now() + mins(4, 10) / Math.min(FAST, 3), onPorch = false;
      while (v.live) {
        await v.sleep(rand(1300, 3000) / Math.min(FAST, 3));
        if (!v.live) return;
        if (reduced) continue;
        if (now() > bandAt) {                        // the band wanders on; its hens follow in their own time
          band.x = clamp(band.x + rand(-1, 1) * rand(80, 240), far.x0 + 40, far.x1 - 40); band.y = rand(far.y0, far.y1);
          bandAt = now() + rand(40, 100) * 1000;
        }
        if (now() > porchAt && !onPorch) {
          onPorch = true;
          porchVisit().catch(function () {}).then(function () { onPorch = false; porchAt = now() + mins(5, 12) / Math.min(FAST, 3); });
        }
        var c = birds[int(0, birds.length - 1)];
        if (!c.busy) moment(c).catch(function () { c.busy = false; });
      }
    }
    // ---- the night roost ----
    // After dark some of the hens are up in the trees behind the coop, and (when there is
    // no snow on the ground) the ducks and geese sleep lying down on the grass at the left
    // end of the pond. Nothing here moves, so it costs the picture frame nothing. The
    // sleepers are the swimming paintings (a bird with no legs showing, sat down) cut off
    // at the waterline, head tucked.
    async function roost(v) {
      var vw = V(), S = MP.art.STRIPS, mix = P.chickens, ms = [], i, m;
      var kinds = [];
      for (i = 0; i < mix.length; i++) kinds.push(S[mix[i][0]] ? mix[i][0] : 'hen');
      for (i = 0; i < 7; i++) {
        var t = P.roost[i % P.roost.length];
        m = v.add($.pondLife, kinds[i % kinds.length], 0.8);
        m.flip.style.filter = 'brightness(2)';      // or a dark hen in a dark tree is not there at all
        m.at(vw.coop[0] + t[0] + rand(-4, 4), vw.coop[1] + t[1]);
        m.face(Math.random() < 0.5 ? 1 : -1);
        m.strip.show(0);
        ms.push(m);
      }
      if (view !== 'winter') {
        var y0 = vw.shore[1] - 14, y1 = 744, gx = rand(905, 1010);
        for (var kind in FLOCK) for (i = 0; i < FLOCK[kind]; i++) {
          var name = kind + '-swim', F = P.foot[name];
          m = v.add($.pondLife, name, FLOCK_S);
          m.flip.firstChild.firstChild.style.clipPath = 'inset(0 0 ' + (S[name].fh - F[1] + 1) + 'px 0)';
          if (kind === 'geese') m.at(gx + rand(-26, 26), rand(y0 + 8, y1));
          else m.at(rand(0, 1) < 0.75 ? rand(880, 1045) : rand(640, 880), rand(y0, y1));
          m.face(Math.random() < 0.5 ? 1 : -1);
          m.strip.show(2);
          m.flip.style.filter = 'brightness(1.5)';      // pale shapes on the dark grass
          ms.push(m);
        }
      }
      await ready(ms);
      if (!v.live) return;
      for (i = 0; i < ms.length; i++) ms[i].on(4000);
      while (v.live) await v.sleep(60000);
    }
    var flockT = null;
    function flockPlan(ms) {
      clearTimeout(flockT);
      flockT = later(ms, function () {
        flockPlan(20000 / Math.min(FAST, 3));
        if (quiet || now() < holdUntil) return;
        // at dusk and dawn one lot goes as the other comes, without waiting for the next weather update
        ['flock', 'chickens', 'roost'].forEach(function (k) { if (out[k] && !fits(k, 'only')) leave(k, 2500); });
        if (!out.flock) begin('flock', null, true);
        if (!out.chickens) begin('chickens', null, true);
        if (!out.roost) begin('roost', null, true);
      });
    }

    // ---- the hen ----
    // Out of the coop's open side, a wander on the grass in front of it with her head
    // down to peck, and back in. Frames: 0-2 walking, 3 head forward, 4 down, 5 pecking.
    async function hen(v) {
      var vw = V(), door = vw.coop[0] + 8, hx = P.henX, y = vw.hen, m = v.add($.pondLife, 'hen', 1);
      var x = rand(hx[0], hx[1]);
      m.at(reduced ? x : door, y);
      m.face(-1);
      m.strip.show(0);
      await ready([m]);
      if (!v.live) return;
      m.on(1200);
      await stroll(v, m, x, y + rand(-3, 2), 12, 0, 2, 6);
      var end = now() + secs(40, 90);
      while (v.live && now() < end) {
        var r = Math.random();
        if (r < 0.6 && !reduced) {
          await m.strip.play({ from: 3, to: 5, fps: 6 });
          for (var i = int(1, 4); i > 0 && v.live; i--) {
            await v.sleep(rand(250, 600));
            m.strip.show(4);
            await v.sleep(140);
            m.strip.show(5);
          }
          await v.sleep(rand(300, 900));
          if (!v.live) return;
          m.strip.show(3);
          await v.sleep(220);
          if (v.live) m.strip.show(0);
        } else if (r < 0.9) {
          await stroll(v, m, clamp(m.x + rand(-34, 34), hx[0], hx[1]), y + rand(-3, 2), 12, 0, 2, 6);
        }
        await v.sleep(rand(700, 2600));
      }
      if (!v.live) return;
      if (reduced) { m.off(1400); await v.sleep(1500); return; }
      await stroll(v, m, door, y, 12, 0, 2, 6, true);
    }

    // ---- the deer and the heron: one painting each, simply there for a while ----
    async function deer(v) {
      var p = P.deer, m = v.add($.pondLife, 'deer', 1);
      m.at(p[0] + rand(-10, 10), p[1] + rand(-4, 2));
      if (Math.random() < 0.4) m.face(-1);
      await ready([m]);
      if (!v.live) return;
      m.on(4500);
      await v.sleep(4500 + secs(50, 130));
      if (!v.live) return;
      m.off(4500);
      await v.sleep(4600);
    }
    async function heron(v) {
      var p = V().heron, m = v.add($.pondLife, 'heron', 1);
      m.at(p[0], p[1]);
      await ready([m]);
      if (!v.live) return;
      m.on(4500);
      var end = now() + 4500 + secs(80, 200);
      while (v.live && now() < end) {
        await v.sleep(rand(9000, 24000) / Math.min(FAST, 3));
        if (v.live && now() < end) ring(v, m.x + 7, m.y + 1, 0.5);
      }
      if (!v.live) return;
      m.off(4500);
      await v.sleep(4600);
    }

    // ---- the wild yeti of the far woods (not the dog) ----
    // A small dark shape standing in a gap in the trees across the pond, never quite
    // plain to see: it comes up slowly, stands a while and is gone. Mostly at night.
    async function woodsman(v) {
      var spots = P.woods, p = spots[int(0, spots.length - 1)], m = v.add($.pondLife, 'woodsman', rand(0.8, 0.95));
      m.at(p[0] + rand(-8, 8), p[1]);
      if (Math.random() < 0.5) m.face(-1);
      m.flip.style.opacity = alt <= -6 ? 0.8 : 0.5;      // half hidden, more so in daylight
      await ready([m]);
      if (!v.live) return;
      m.on(9000);
      await v.sleep(9000 + secs(40, 90));
      if (!v.live) return;
      m.off(7000);
      await v.sleep(7100);
    }

    // ---- the juncos ----
    // Two on the rail (one strip: both up, the left one pecks, both, the right one). They
    // drop in from the upper right, peck about, and flit off the same way; also at once
    // when Yeti walks by or the cardinal comes (flee).
    async function juncos(v) {
      var p = P.juncos, m = v.add($.railLife, 'juncos', 1), x = p[0] + rand(-10, 10);
      function railY() { return p[1] + (isDry() ? G.bird.dryDY : 0); }
      m.strip.show(0);
      m.at(reduced ? x : x + 90, reduced ? railY() : railY() - 150);
      v.flee = function () {
        if (reduced) { m.off(600); return 600; }
        m.off(300);
        m.go(m.x + 100, m.y - 160, 420, 'ease-in');
        return 440;
      };
      await ready([m]);
      if (!v.live) return;
      m.on(reduced ? 1200 : 300);
      m.go(x, railY(), 520, 'cubic-bezier(0.2, 0.7, 0.3, 1)');
      await v.sleep(700);
      var end = now() + secs(35, 80), f = 0;
      while (v.live && now() < end) {
        await v.sleep(rand(500, 2200));
        if (!v.live) return;
        if (m.y !== railY()) m.at(x, railY());      // the porch changed under them
        if (!reduced) {
          f = f && Math.random() < 0.6 ? 0 : int(0, 3);
          m.strip.show(f);
        }
      }
      if (!v.live) return;
      m.strip.show(0);
      await v.sleep(350);
      if (v.live) await v.sleep(v.flee());
    }

    // ---- the bird at the feeder ----
    // One kind of bird a day, from those that really come in that month, in a fixed round
    // so it is never the same two days running. It comes and goes through the day: flies
    // in to one of the two perches (facing the feeder), looks about, leans down for a
    // seed, fluffs up, now and then flutters over to the other perch, and is off again.
    // Its name shows below the feeder while it is there. Not at night, in rain or a storm.
    function todayBird() {
      if (!today) return null;
      var m = today.m, list = MP.art.FEEDER.birds.filter(function (b) {
        var r = b[2];
        return !r || (r[0] <= r[1] ? m >= r[0] && m <= r[1] : m >= r[0] || m <= r[1]);
      });
      if (!list.length) return null;
      var n = Math.round(Date.UTC(today.y, today.m - 1, today.d) / 86400000);
      return list[(list.length % 3 ? n * 3 : n) % list.length];
    }
    async function feederBird(v) {
      var Fd = MP.art.FEEDER, b = todayBird();
      if (!b) return;
      var m = v.add($.feederLife, 'bird-' + b[0], 1), side = Math.random() < 0.5 ? 'left' : 'right';
      function sign() { return side === 'left' ? -1 : 1; }
      // painted facing left: right for the right perch, turned round on the left one
      function settle() { m.face(side === 'left' ? -1 : 1); }
      var p = Fd.perch[side], ease = 'cubic-bezier(0.2, 0.7, 0.3, 1)';
      settle();
      m.strip.show(0);
      m.at(reduced ? p[0] : p[0] + sign() * 110, reduced ? p[1] : p[1] - 150);
      v.flee = function () {
        $.feederName.classList.remove('on');
        if (reduced) { m.off(600); return 600; }
        m.strip.show(0);
        m.off(300);
        m.go(m.x + sign() * 120, m.y - 160, 420, 'ease-in');
        return 440;
      };
      await ready([m]);
      if (!v.live) return;
      $.feederName.textContent = b[1];
      m.on(reduced ? 1200 : 300);
      m.go(p[0], p[1], 520, ease);
      await v.sleep(700);
      if (!v.live) return;
      $.feederName.classList.add('on');
      var end = now() + secs(45, 110);
      while (v.live && now() < end) {
        await v.sleep(rand(900, 2600));
        if (!v.live) return;
        if (reduced) continue;
        var r = Math.random();
        if (r < 0.42) {                               // down for a seed and up again
          m.strip.show(2);
          await v.sleep(rand(450, 900));
          if (!v.live) return;
          m.strip.show(0);
        } else if (r < 0.62) m.strip.show(1);
        else if (r < 0.74) m.strip.show(3);
        else if (r < 0.81) {                          // over to the other perch
          m.strip.show(0);
          m.go((Fd.perch.left[0] + Fd.perch.right[0]) / 2, p[1] - 64, 200, 'ease-out');
          await v.sleep(200);
          if (!v.live) return;
          side = side === 'left' ? 'right' : 'left';
          p = Fd.perch[side];
          settle();
          m.go(p[0], p[1], 220, 'ease-in');
          await v.sleep(260);
        } else m.strip.show(0);
      }
      if (!v.live) return;
      m.strip.show(0);
      await v.sleep(350);
      if (v.live) await v.sleep(v.flee());
    }
    var feederT = null;
    function feederPlan(ms) {
      clearTimeout(feederT);
      feederT = later(ms, function () {
        feederPlan(mins(1.2, 4));
        if (quiet || now() < holdUntil || out.feeder) return;
        begin('feeder', null, true);
      });
    }

    // ---- a leaf ----
    // One painted leaf comes loose from the autumn branch and rocks its way down behind
    // the rail (animals.css sways and turns it); it is gone below the porch floor.
    async function leaf(v) {
      var m = v.add($.leafFall, 'leaf-' + int(1, 3), rand(0.7, 1));
      var x = rand(1340, 1760), ms = rand(13000, 17000);
      m.el.classList.add('leaf');
      m.flip.style.animationDuration = rand(2.6, 3.6).toFixed(2) + 's';
      m.at(x, rand(190, 300));
      await ready([m]);
      if (!v.live) return;
      m.on(900);
      m.go(x - rand(60, 220), 1010, ms);
      await v.sleep(ms - 500);
      if (v.live) m.off(400);
      await v.sleep(500);
    }

    // animals.css must be there (an old copy of the page would not have it): without
    // it they would lie loose on the page, so then no one comes
    var cssOK = false;
    function styled() {
      if (!cssOK) cssOK = !!$.pondLife && getComputedStyle($.pondLife).position === 'absolute';
      return cssOK;
    }

    var ROUTINE = { swim: swim, walk: walk, hen: hen, deer: deer, heron: heron, juncos: juncos, leaf: leaf, woodsman: woodsman, feeder: feederBird, flock: flock, chickens: chickens, roost: roost };

    // ---- coming out ----
    // how: 'swim' or 'walk' to ask for one way; left out, the usual way (walking a
    // quarter of the time when both fit). False when the kind does not fit now. own:
    // it comes by itself (not asked for), so it does not push anyone off the lawn.
    function begin(kind, how, own) {
      var w = ways(kind);
      if (!w.length || (how && w.indexOf(how) < 0) || !styled()) return false;
      if (out[kind]) return true;                 // already out
      how = how || (w.length > 1 && Math.random() < 0.25 ? w[1] : w[0]);
      var v = visit(kind, how), wait = 0;
      // the deer and the walkers share the lawn: whoever is there makes way first
      if (onLawn(kind, how)) {
        for (var k in out) {
          if (!onLawn(k, out[k].how)) continue;
          if (own) { if (w.indexOf('swim') < 0) return false; v.how = how = 'swim'; break; }
          leave(k, 1500); wait = 1700;
        }
      }
      out[kind] = v;
      v.sleep(wait).then(function () { return v.live ? ROUTINE[how === 'only' ? kind : how](v) : null; })
        .catch(function (e) { if (window.console) console.error(e); })
        .then(function () { if (v.live) drop(v); });
      return true;
    }
    function onLawn(kind, how) { return kind === 'deer' || how === 'walk'; }
    function pick() {
      var list = [], total = 0, i, busy = false;
      for (var o in out) if (onLawn(o, out[o].how)) busy = true;
      for (i = 0; i < KINDS.length; i++) {
        var k = KINDS[i], wt = out[k] || !ways(k).length || (busy && k === 'deer') ? 0 : weight(k);
        if (wt > 0) { list.push([k, wt]); total += wt; }
      }
      var r = Math.random() * total;
      for (i = 0; i < list.length; i++) { r -= list[i][1]; if (r <= 0) return list[i][0]; }
      return null;
    }
    function plan(ms) {
      clearTimeout(nextT);
      nextT = later(ms, function () {
        plan(mins(1, 3));
        if (quiet || now() < holdUntil) return;
        var n = 0;
        for (var k in out) if (k !== 'leaf' && k !== 'feeder' && k !== 'flock' && k !== 'chickens' && k !== 'roost') n++;
        if (n >= 2 || (n === 1 && Math.random() > 0.3)) return;   // never busy
        if (alt <= -6 && Math.random() > 0.15) return;            // the night is quiet
        k = pick();
        if (k) begin(k, null, true);
      });
    }

    return {
      start: function () { P = MP.art.POND; },
      // called on every update: the view wanted, the weather, the sun's height
      ambient: function (vk, w, a, c) {
        var moved = view !== null && vk !== view;
        view = vk; weather = w; alt = a;
        if (c) today = { y: c.y, m: c.m, d: c.d };
        if (!started) { started = true; plan(rand(20, 50) * 1000 / FAST); feederPlan(rand(8, 25) * 1000 / FAST); flockPlan(3000); }
        var key = vk + '|' + w + '|' + (a > 1 ? 'd' : a > -1 ? 't' : 'n') + (yeti.away() ? 'A' : '') + (yeti.walking() ? 'W' : '') + (bird.isHere() ? 'B' : '');
        if (key === lastKey) return;
        lastKey = key;
        // whoever no longer fits goes; when the view changes they all go (each view has
        // its own shore), and no one comes until the new view has faded in
        for (var k in out) if (moved || !fits(k, out[k].how)) leave(k, moved ? 1200 : 2000);
        if (moved) holdUntil = now() + 5000;
      },
      list: function () { return KINDS.filter(function (k) { return ways(k).length > 0; }); },
      show: function (kind, how) { return begin(kind, how); },
      debug: function (kind, how) { return begin(kind, how); },
      quiet: function (on) { quiet = !!on; return quiet; },
      state: function () {
        var o = {};
        for (var k in out) o[k] = out[k].how;
        return { out: o, quiet: quiet, view: view };
      }
    };
  })();

  function setLettersVisible(on) { css($.mailLetters, 'opacity', on ? '1' : '0'); }

  MP.scene = { init: init, update: update, yeti: yeti, bird: bird, blue: blue, animals: animals, resetSnow: resetSnow, setLettersVisible: setLettersVisible };
})();
