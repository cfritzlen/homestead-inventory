/*
  scene.js — FRAME. Makes the drawn scene follow time, season and weather, and moves
  Yeti and the cardinal.
  Holds:
    MP.scene.init(svg, stage)       builds the artwork (via MP.art) and caches elements
    MP.scene.update(cond, dtSec)    sky colours, sun, moon, stars, light tints, lantern,
                                    windows, mist, clouds, snow build-up, particles
    MP.scene.yeti                   Yeti's states: asleep, resting, alert, watching, farewell
    MP.scene.bird                   the cardinal: flyIn, flyOut, envelope on the rail
  Depends on MP.astro, MP.art and MP.fx (weather-fx.js). Only transform and opacity are
  animated; colours change only when the light really changes.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};
  var A, $ = {}, stage, lastKey = '', reduced = false;

  // ---------- colour helpers ----------
  function hex(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
  function toHex(a) {
    var s = '#';
    for (var i = 0; i < 3; i++) { var v = Math.max(0, Math.min(255, Math.round(a[i]))); s += (v < 16 ? '0' : '') + v.toString(16); }
    return s;
  }
  function mix(c1, c2, t) { var a = hex(c1), b = hex(c2); return toHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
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
  // Light laid over the land and the porch: [alt, colour, opacity]
  var TINT_AM = [[-90, '#0a1636', 0.6], [-12, '#0d1a40', 0.56], [-6, '#2a2a5c', 0.42], [-2, '#6a3a6a', 0.26], [2, '#c8643a', 0.18], [6, '#e09040', 0.1], [15, '#f0c070', 0.04], [30, '#ffffff', 0]];
  var TINT_PM = [[-90, '#0a1636', 0.6], [-12, '#0d1a40', 0.56], [-6, '#3a2a5a', 0.42], [-2, '#8a3a50', 0.28], [2, '#d0602a', 0.3], [6, '#e88a30', 0.24], [12, '#f0a040', 0.14], [20, '#f0b060', 0.05], [30, '#ffffff', 0]];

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

  function sunScreen(alt, az) {
    var x = 960 + (az - 180) * (960 / 95);
    var s = Math.sin(Math.max(alt, -10) * Math.PI / 180);
    var y = s >= 0 ? 500 - 430 * Math.pow(s, 0.8) : 500 - s * 600;
    // keep the sun and moon out from behind the clock (top left) and the weather line (top right)
    return [x, Math.max(y, skyFloor(x))];
  }
  function ramp(x, a, b) { return Math.max(0, Math.min(1, (x - a) / (b - a))); }
  function skyFloor(x) {
    var clock = ramp(x, 60, 200) * (1 - ramp(x, 800, 940));
    var wx = ramp(x, 1240, 1380);
    return 60 + Math.max(clock * 210, wx * 150);
  }

  function moonPath(p, r) {
    var k = Math.cos(2 * Math.PI * p), rx = Math.abs(k) * r, waxing = p < 0.5;
    var sweep = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
    return 'M0,' + (-r) + ' A' + r + ',' + r + ' 0 0 ' + (waxing ? 1 : 0) + ' 0,' + r +
      ' A' + rx.toFixed(1) + ',' + r + ' 0 0 ' + sweep + ' 0,' + (-r) + ' Z';
  }

  var snowDepth = -1, flashTimer = 0, lastSeason = null;

  function init(svg, stageEl) {
    A = MP.astro; stage = stageEl;
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }
    MP.art.buildScene(svg);
    var ids = ['sk0', 'sk1', 'sk2', 'sk3', 'stars', 'constellation', 'moonG', 'moonLit', 'sunG', 'sunDisc', 'clouds', 'overcast',
      'mist', 'landTint', 'porchTint', 'lampGlowG', 'lanternDark', 'winHalos', 'yeti', 'yHead', 'cardinal', 'cBird', 'cCarry', 'railEnvelope', 'mailLetters'];
    for (var i = 0; i < ids.length; i++) $[ids[i]] = svg.getElementById ? svg.getElementById(ids[i]) : document.getElementById(ids[i]);
    $.flash = document.getElementById('flash');
    MP.fx.init(document.getElementById('fx'), reduced);
    yeti.start();
  }

  function attr(el, name, val) { if (el && el.getAttribute(name) !== String(val)) el.setAttribute(name, val); }

  // cond: { y, m, d, minutes, season, weather, tempF }
  function update(cond, dt) {
    var sun = A.sunPosition(cond.y, cond.m, cond.d, cond.minutes);
    var times = A.sunTimes(cond.y, cond.m, cond.d);
    var morning = cond.minutes < times.noon;
    var w = cond.weather, g = GREY[w] || 0, dk = DARK[w] || 1;
    var alt = sun.alt;
    var night = clamp((-alt - 4) / 8, 0, 1); // 0 day .. 1 full night
    var day = clamp((alt + 6) / 14, 0, 1);

    // stage classes for CSS (season, weather, lamp, dark windows)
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
      var t = sample(morning ? TINT_AM : TINT_PM, alt, 2);
      var tintCol = mix(t[0], '#4c5662', g * 0.5 * day), tintOp = t[1] + g * 0.16 * day + (w === 'storm' ? 0.08 : 0);
      // the far land sits under the open sky and darkens faster than the porch
      attr($.landTint, 'fill', tintCol); attr($.landTint, 'opacity', Math.min(0.74, tintOp * 1.4).toFixed(3));
      attr($.porchTint, 'fill', tintCol); attr($.porchTint, 'opacity', Math.min(0.66, tintOp * 1.05).toFixed(3));
      stage.style.setProperty('--tint', tintCol);
      stage.style.setProperty('--tint-op', Math.min(0.62, tintOp).toFixed(3));
      var cloudCol = mix(grey(sk[1], 0.6, 1), '#ffffff', 0.25 + 0.55 * day);
      if (alt > -6 && alt < 8) cloudCol = mix(cloudCol, sk[3], 0.45);
      attr($.clouds, 'fill', grey(cloudCol, g * 0.6, dk));
      attr($.overcast, 'fill', grey(mix(sk[1], '#9aa2aa', 0.55 * day), 0.7, dk * (0.5 + 0.5 * day)));
      attr($.sunDisc, 'fill', mix('#ff9c4a', '#fff6d8', clamp(alt / 14, 0, 1)));
    }

    // sun
    var sp = sunScreen(alt, sun.az);
    attr($.sunG, 'transform', 'translate(' + sp[0].toFixed(1) + ',' + sp[1].toFixed(1) + ')');
    attr($.sunG, 'opacity', (alt > -3 ? (1 - g * 0.95) : 0).toFixed(2));
    // moon, correct phase
    var moon = A.moonInfo(cond.y, cond.m, cond.d, cond.minutes);
    var mp = sunScreen(moon.alt, moon.az);
    attr($.moonG, 'transform', 'translate(' + mp[0].toFixed(1) + ',' + mp[1].toFixed(1) + ')');
    var mPath = moonPath(moon.phase, 34);
    attr($.moonLit, 'd', mPath);
    var mOp = moon.alt > -2 && moon.illum > 0.03 ? (0.35 + 0.65 * night) * (1 - g * 0.9) : 0;
    attr($.moonG, 'opacity', mOp.toFixed(2));
    // stars and the constellation
    var clearness = 1 - Math.min(1, g * 1.4);
    attr($.stars, 'opacity', (night * clearness).toFixed(2));
    attr($.constellation, 'opacity', (night > 0.9 && w === 'clear') ? '0.85' : '0');
    // windows and lantern
    attr($.winHalos, 'opacity', clamp(night * 1.3, 0, 1).toFixed(2));
    attr($.lampGlowG, 'opacity', clamp((3 - alt) / 8, 0, 1).toFixed(2));
    attr($.lanternDark, 'opacity', alt < 3 ? '0' : '0.82');
    // overcast deck
    attr($.overcast, 'opacity', ({ overcast: 0.9, rain: 0.95, storm: 1, snow: 0.8, mist: 0.6 })[w] || 0);
    // mist: chosen weather, or a soft valley mist after dawn in the green seasons
    var mistOp = 0;
    if (w === 'mist') mistOp = 0.95;
    else if (w === 'rain') mistOp = 0.3;
    else if (morning && cond.season !== 'winter' && (w === 'clear' || w === 'partly')) mistOp = 0.5 * clamp(1 - Math.abs(alt - 3) / 9, 0, 1);
    attr($.mist, 'opacity', mistOp.toFixed(2));

    // snow builds up while it snows; lingers in a winter cold snap; melts when warm
    if (cond.season !== lastSeason) { lastSeason = cond.season; snowDepth = -1; }
    if (snowDepth < 0) snowDepth = (w === 'snow' ? 0.65 : cond.season === 'winter' ? 0.5 : 0);
    if (w === 'snow') snowDepth = Math.min(1, snowDepth + dt / 90);
    else if (cond.tempF > 34) snowDepth = Math.max(0, snowDepth - dt / 40);
    stage.style.setProperty('--snow-thin', clamp(snowDepth * 2.2, 0, 1).toFixed(2));
    stage.style.setProperty('--snow-thick', clamp(snowDepth * 2 - 1, 0, 1).toFixed(2));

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
    return { alt: alt, night: night, morning: morning, times: times, snowDepth: snowDepth };
  }

  function resetSnow() { snowDepth = -1; }

  // ---------- Yeti ----------
  var yeti = (function () {
    var hold = null, base = 'resting', current = '', timers = [], weatherNow = 'clear';
    function apply() {
      var s = hold || base;
      if (s === current) return;
      current = s;
      var el = $.yeti;
      el.setAttribute('class', 'y-' + s);
    }
    function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
    function blink() {
      if (current !== 'asleep' && !document.hidden) {
        $.yeti.classList.add('blink');
        setTimeout(function () { $.yeti.classList.remove('blink'); }, 190);
      }
      later(blink, 4000 + Math.random() * 5000);
    }
    function flick() {
      if (current !== 'asleep' && !document.hidden) {
        $.yeti.classList.add('flick');
        setTimeout(function () { $.yeti.classList.remove('flick'); }, 800);
      }
      later(flick, 9000 + Math.random() * 12000);
    }
    function look() {
      // now and then he watches the weather
      if (current === 'resting' && (weatherNow === 'snow' || weatherNow === 'rain' || weatherNow === 'storm' || Math.random() < 0.3)) {
        $.yeti.classList.add('lookup');
        setTimeout(function () { $.yeti.classList.remove('lookup'); }, 4200);
      }
      later(look, 16000 + Math.random() * 14000);
    }
    return {
      start: function () { apply(); if (!reduced) { later(blink, 3000); later(flick, 6000); later(look, 12000); } },
      ambient: function (alt, w) { weatherNow = w; base = alt < -6 ? 'asleep' : 'resting'; apply(); },
      hold: function (s) { hold = s; apply(); },
      release: function () { hold = null; apply(); },
      state: function () { return current; }
    };
  })();

  // ---------- the cardinal ----------
  var bird = (function () {
    var anim = null, perched = false;
    function perchY() {
      var d = Math.max(0, snowDepth);
      return 584 - (d > 0 ? 8 * Math.min(1, d * 2.2) : 0) - 16 * clamp(d * 2 - 1, 0, 1);
    }
    function place(x, y, dir) {
      $.cardinal.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') scale(' + (1.45 * dir) + ',1.45)');
    }
    function bez(p0, p1, p2, p3, t) {
      var u = 1 - t;
      return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
    }
    function fly(path, ms, ease, dir, done) {
      var token = anim = {};
      $.cBird.setAttribute('class', 'flying');
      $.cardinal.setAttribute('opacity', '1');
      if (reduced) { place(path[3][0], path[3][1], dir); done(); return; }
      var t0 = null;
      function step(ts) {
        if (anim !== token) return; // a newer flight took over
        if (t0 === null) t0 = ts;
        var t = Math.min(1, (ts - t0) / ms), e = ease(t);
        place(bez(path[0][0], path[1][0], path[2][0], path[3][0], e), bez(path[0][1], path[1][1], path[2][1], path[3][1], e), dir);
        if (t < 1) MP.nextFrame(step); else { anim = null; done(); }
      }
      MP.nextFrame(step);
    }
    return {
      // envelope: true when it carries a letter in its beak
      flyIn: function (carry, done) {
        $.cCarry.setAttribute('opacity', carry ? '1' : '0');
        var y = perchY();
        fly([[2090, 110], [1760, -30], [1450, y - 260], [1330, y]], 3400, function (t) { return 1 - Math.pow(1 - t, 2.4); }, 1, function () {
          $.cBird.setAttribute('class', 'perched landing');
          perched = true;
          setTimeout(function () { $.cBird.setAttribute('class', 'perched'); }, 700);
          if (done) done();
        });
      },
      setDown: function () { // puts the envelope on the rail beside him
        $.cCarry.setAttribute('opacity', '0');
        $.railEnvelope.setAttribute('transform', 'translate(1262,' + (perchY() - 10).toFixed(0) + ') rotate(-6)');
        $.railEnvelope.setAttribute('opacity', '1');
      },
      pickUp: function () { $.railEnvelope.setAttribute('opacity', '0'); $.cCarry.setAttribute('opacity', '1'); },
      clearRail: function () { $.railEnvelope.setAttribute('opacity', '0'); },
      flyOut: function (carry, done) {
        $.railEnvelope.setAttribute('opacity', '0');
        $.cCarry.setAttribute('opacity', carry ? '1' : '0');
        var y = perchY();
        perched = false;
        fly([[1330, y], [1420, y - 160], [1700, 40], [2120, -160]], 2900, function (t) { return t * t * (1.6 - 0.6 * t); }, -1, function () {
          $.cardinal.setAttribute('opacity', '0');
          if (done) done();
        });
      },
      isPerched: function () { return perched; }
    };
  })();

  function setLettersVisible(on) { if ($.mailLetters) $.mailLetters.setAttribute('opacity', on ? '1' : '0'); }

  MP.scene = { init: init, update: update, yeti: yeti, bird: bird, resetSnow: resetSnow, setLettersVisible: setLettersVisible };
})();
