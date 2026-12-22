/*
  weather-fx.js — FRAME. Rain, snow, fireflies and falling autumn leaves on one small canvas.
  Holds: MP.fx.init(canvas, reduced), MP.fx.set(config), MP.fx.pause(bool).
  The canvas is 960x540 drawn under CSS at 1920x1080 (half resolution is plenty for soft
  particles and costs a quarter of the pixels). At most 150 particles, about 30 frames a
  second (MP.fx.rate(n) lowers that), stopped while the page is hidden. With reduced
  motion, particles hold still.
  Holds also: MP.fx.rate(perSecond).
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};
  var cv, ctx, parts = [], cfg = {}, raf = null, last = 0, paused = false, reduced = false, key = '';
  var W = 960, H = 540, MAX = 150;
  var gap = 0.033; // seconds between drawings; MP.fx.rate(perSecond) changes it

  function rand(a, b) { return a + Math.random() * (b - a); }

  function make(kind, anywhere) {
    var p = { kind: kind, x: rand(0, W), y: anywhere ? rand(0, H) : rand(-40, -5), r: 1, vx: 0, vy: 0, ph: rand(0, 6.28), a: 1 };
    if (kind === 'rain') { p.vy = rand(320, 420); p.vx = -40; p.len = rand(8, 14); p.a = rand(0.25, 0.5); }
    else if (kind === 'snow') { p.r = rand(0.8, 2.4); p.vy = rand(14, 34) * (0.6 + p.r / 3); p.vx = rand(-6, 6); p.a = rand(0.6, 0.95); }
    else if (kind === 'fly') { p.x = rand(0, W); p.y = rand(300, 520); p.r = rand(1.2, 2); p.vx = rand(-8, 8); p.vy = rand(-5, 5); }
    else if (kind === 'leaf') {
      p.x = rand(560, W + 40); p.y = anywhere ? rand(60, H) : rand(80, 160); p.vy = rand(18, 30); p.vx = rand(-26, -10);
      p.r = rand(4, 6.5); p.rot = rand(0, 6.28); p.spin = rand(-2, 2);
      p.col = ['#b8321e', '#d9622b', '#e39a2d', '#a5281c'][Math.floor(Math.random() * 4)];
    }
    return p;
  }

  function counts() {
    var c = { rain: 0, snow: 0, fly: 0, leaf: 0 };
    if (cfg.weather === 'rain') c.rain = 110;
    if (cfg.weather === 'storm') c.rain = 140;
    if (cfg.weather === 'snow') c.snow = 130;
    if (cfg.fireflies) c.fly = 28;
    if (cfg.leaves) c.leaf = 7;
    var total = c.rain + c.snow + c.fly + c.leaf;
    if (total > MAX) { var k = MAX / total; for (var n in c) c[n] = Math.floor(c[n] * k); }
    return c;
  }

  function rebuild() {
    var c = counts(), next = [];
    for (var kind in c) {
      var have = parts.filter(function (p) { return p.kind === kind; });
      for (var i = 0; i < c[kind]; i++) next.push(have[i] || make(kind, true));
    }
    parts = next;
    if (parts.length && !raf && !paused && !reduced) { raf = true; MP.nextFrame(frame); }
    if (!parts.length) ctx.clearRect(0, 0, W, H);
    if (reduced) draw(0);
  }

  function frame(ts) {
    raf = null;
    if (paused || !parts.length) return;
    var dt = last ? Math.min(0.25, (ts - last) / 1000) : gap;
    if (dt >= gap - 0.003 || !last) { // about 30 fps, or the slower rate a small device asked for
      last = ts;
      draw(reduced ? 0 : dt);
    }
    if (!reduced) {
      raf = true;
      // at a slow rate, sleep between drawings instead of waking for every screen refresh
      if (gap > 0.05) setTimeout(function () { MP.nextFrame(frame); }, gap * 1000 - 20);
      else MP.nextFrame(frame);
    }
  }

  function draw(dt) {
    ctx.clearRect(0, 0, W, H);
    var t = Date.now() / 1000;
    var dim = 1 - 0.4 * (cfg.night || 0); // snow and rain catch less light at night
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.kind === 'rain') {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y > H) { parts[i] = make('rain'); continue; }
        ctx.strokeStyle = 'rgba(214,226,240,' + (p.a * dim).toFixed(2) + ')';
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx * 0.03, p.y - p.len); ctx.stroke();
      } else if (p.kind === 'snow') {
        p.y += p.vy * dt; p.x += (p.vx + Math.sin(t * 0.8 + p.ph) * 8) * dt;
        if (p.y > H + 4) { parts[i] = make('snow'); continue; }
        ctx.fillStyle = 'rgba(255,255,255,' + (p.a * dim).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      } else if (p.kind === 'fly') {
        p.x += (p.vx + Math.sin(t * 0.7 + p.ph) * 6) * dt; p.y += (p.vy + Math.cos(t * 0.5 + p.ph) * 4) * dt;
        if (p.x < -10 || p.x > W + 10 || p.y < 260 || p.y > H) { parts[i] = make('fly', true); continue; }
        var glow = Math.max(0, Math.sin(t * 1.3 + p.ph * 3));
        if (glow < 0.05) continue;
        ctx.fillStyle = 'rgba(240,226,120,' + (0.18 * glow) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(255,246,170,' + (0.9 * glow) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      } else if (p.kind === 'leaf') {
        p.y += p.vy * dt; p.x += (p.vx + Math.sin(t * 1.2 + p.ph) * 22) * dt; p.rot += p.spin * dt;
        if (p.y > H + 10 || p.x < -20) { parts[i] = make('leaf'); continue; }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, 0.55 + 0.45 * Math.sin(t * 2 + p.ph));
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.quadraticCurveTo(p.r, 0, 0, p.r); ctx.quadraticCurveTo(-p.r, 0, 0, -p.r); ctx.fill();
        ctx.restore();
      }
    }
  }

  MP.fx = {
    init: function (canvas, red) {
      cv = canvas; reduced = !!red;
      try { ctx = cv.getContext('2d'); } catch (e) { ctx = null; }
    },
    set: function (c) {
      if (!ctx) return;
      cfg = c;
      var k = c.weather + '|' + c.fireflies + '|' + c.leaves;
      if (k !== key) { key = k; rebuild(); }
    },
    // Drawings per second (30 unless told otherwise). The picture frame asks for fewer:
    // every drawing makes its small processor redraw the whole screen.
    rate: function (perSecond) { gap = 1 / Math.max(2, Math.min(30, perSecond || 30)); },
    pause: function (on) {
      paused = on;
      if (!on && parts.length && !raf) { last = 0; raf = true; MP.nextFrame(frame); }
    }
  };
})();
