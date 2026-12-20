/*
  art.js — FRAME. All the artwork, drawn as SVG strings.
  Holds: the scene layers (sky, stars, sun, moon, clouds, the countryside around Millerton,
  the porch, the maple branch, Yeti, the cardinal, snow caps, light overlays) and small
  icons used by the panels and the phone (sun and moon faces, weather marks, play, mic).
  Season colors are NOT set here: shapes carry class names (ridge2, field1, crown1, leafA ...)
  and css/frame.css colors them per season (.s-winter, .s-spring, .s-summer, .s-autumn).
  Everything is generated once at start-up from a fixed random seed, so the place
  always looks the same. Depends on nothing.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};

  // ---------- small helpers ----------
  function rng(seed) { // mulberry32, deterministic
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function pt(p) { return f(p[0]) + ',' + f(p[1]); }

  // Catmull-Rom spline through points, sampled about every `step` px
  function spline(pts, closed, step) {
    var out = [], n = pts.length, last = closed ? n : n - 1;
    for (var i = 0; i < last; i++) {
      var p0 = pts[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)];
      var p1 = pts[i], p2 = pts[(i + 1) % n];
      var p3 = pts[closed ? (i + 2) % n : Math.min(i + 2, n - 1)];
      var len = Math.sqrt((p2[0] - p1[0]) * (p2[0] - p1[0]) + (p2[1] - p1[1]) * (p2[1] - p1[1]));
      var steps = Math.max(1, Math.round(len / step));
      for (var s = 0; s < steps; s++) {
        var t = s / steps, t2 = t * t, t3 = t2 * t;
        out.push([
          0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
        ]);
      }
    }
    if (!closed) out.push(pts[n - 1]);
    return out;
  }

  // Closed outline with soft fur tufts swept in one direction.
  // amp = tuft length, step = tuft spacing, lean = sweep along the outline
  function fur(pts, amp, step, seed, lean) {
    var rnd = rng(seed), sp = spline(pts, true, step), n = sp.length, area = 0, i;
    for (i = 0; i < n; i++) { var a = sp[i], b = sp[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    var sign = area > 0 ? 1 : -1;
    lean = lean === undefined ? 0.5 : lean;
    var d = 'M' + pt(sp[0]);
    for (i = 0; i < n; i++) {
      var p = sp[i], q = sp[(i + 1) % n];
      var dx = q[0] - p[0], dy = q[1] - p[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = sign * dy / len, ny = sign * -dx / len, tx = dx / len, ty = dy / len;
      var r = 0.55 + rnd() * 0.9;
      var tip = [p[0] + dx * 0.62 + nx * amp * r + tx * amp * lean, p[1] + dy * 0.62 + ny * amp * r + ty * amp * lean];
      var c1 = [p[0] + dx * 0.25 + nx * amp * r * 0.55, p[1] + dy * 0.25 + ny * amp * r * 0.55];
      var c2 = [p[0] + dx * 0.9 + nx * amp * 0.15, p[1] + dy * 0.9 + ny * amp * 0.15];
      d += 'Q' + pt(c1) + ' ' + pt(tip) + 'Q' + pt(c2) + ' ' + pt(q);
    }
    return d + 'Z';
  }

  function inside(poly, x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }

  // Short curved fur strokes scattered inside an outline
  function furStrokes(pts, count, seed, cls, angle, len) {
    var rnd = rng(seed), poly = spline(pts, true, 20), out = '', minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (var i = 0; i < poly.length; i++) {
      minx = Math.min(minx, poly[i][0]); maxx = Math.max(maxx, poly[i][0]);
      miny = Math.min(miny, poly[i][1]); maxy = Math.max(maxy, poly[i][1]);
    }
    var made = 0, guard = 0;
    while (made < count && guard++ < count * 20) {
      var x = minx + rnd() * (maxx - minx), y = miny + rnd() * (maxy - miny);
      if (!inside(poly, x, y)) continue;
      var a = (angle + (rnd() - 0.5) * 40) * Math.PI / 180, l = len * (0.6 + rnd() * 0.8);
      var ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
      var cx = (x + ex) / 2 + Math.sin(a) * l * 0.25, cy = (y + ey) / 2 - Math.cos(a) * l * 0.25;
      out += '<path class="' + cls + '" d="M' + f(x) + ',' + f(y) + 'Q' + f(cx) + ',' + f(cy) + ' ' + f(ex) + ',' + f(ey) + '"/>';
      made++;
    }
    return out;
  }

  // ---------- defs ----------
  function defs() {
    return '<defs>' +
      '<linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop id="sk0" offset="0" stop-color="#2f6fbf"/><stop id="sk1" offset="0.3" stop-color="#7fb0e0"/>' +
      '<stop id="sk2" offset="0.42" stop-color="#bcd8ec"/><stop id="sk3" offset="0.5" stop-color="#dfeaf0"/></linearGradient>' +
      '<radialGradient id="sunGlow"><stop offset="0" stop-color="#fff4d0" stop-opacity="0.85"/><stop offset="0.25" stop-color="#ffd890" stop-opacity="0.45"/><stop offset="1" stop-color="#ffd890" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="moonGlow"><stop offset="0" stop-color="#f3ecd2" stop-opacity="0.35"/><stop offset="1" stop-color="#f3ecd2" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="lampGlow"><stop offset="0" stop-color="#ffcf73" stop-opacity="0.75"/><stop offset="0.35" stop-color="#f6a640" stop-opacity="0.28"/><stop offset="1" stop-color="#f6a640" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="winGlow"><stop offset="0" stop-color="#ffd27a" stop-opacity="0.6"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="mistGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f2" stop-opacity="0"/><stop offset="0.5" stop-color="#eef1f2" stop-opacity="0.85"/><stop offset="1" stop-color="#eef1f2" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="postGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3b24"/><stop offset="0.35" stop-color="#8a6240"/><stop offset="0.7" stop-color="#6e4b30"/><stop offset="1" stop-color="#3f2817"/></linearGradient>' +
      '<linearGradient id="beamGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c5636"/><stop offset="0.7" stop-color="#5e3f27"/><stop offset="1" stop-color="#3a2516"/></linearGradient>' +
      '<linearGradient id="railGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d6643"/><stop offset="1" stop-color="#5b3c25"/></linearGradient>' +
      '<linearGradient id="picketGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a4730"/><stop offset="0.4" stop-color="#875f3e"/><stop offset="1" stop-color="#4c311f"/></linearGradient>' +
      '<linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3c26"/><stop offset="1" stop-color="#7d573a"/></linearGradient>' +
      '<linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9cd84"/><stop offset="0.45" stop-color="#c39a4c"/><stop offset="1" stop-color="#7f5f26"/></linearGradient>' +
      '<linearGradient id="bodyFur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf8f1"/><stop offset="0.55" stop-color="#efe7d8"/><stop offset="1" stop-color="#d6c9b2"/></linearGradient>' +
      '<linearGradient id="headFur" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1e8d8"/><stop offset="0.5" stop-color="#fbf8f2"/><stop offset="1" stop-color="#efe6d6"/></linearGradient>' +
      '<linearGradient id="earFur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2cfae"/><stop offset="1" stop-color="#cdb38c"/></linearGradient>' +
      '<linearGradient id="ruffFur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9e0cf"/><stop offset="0.6" stop-color="#fdfbf6"/><stop offset="1" stop-color="#f1e9da"/></linearGradient>' +
      '<linearGradient id="blanketShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/></linearGradient>' +
      '<pattern id="plaid" width="96" height="96" patternUnits="userSpaceOnUse" patternTransform="rotate(-4)">' +
      '<rect width="96" height="96" fill="#8d2626"/>' +
      '<rect x="0" y="30" width="96" height="22" fill="#2c4a34" opacity="0.8"/><rect x="30" y="0" width="22" height="96" fill="#2c4a34" opacity="0.7"/>' +
      '<rect x="0" y="62" width="96" height="5" fill="#e9dcc0" opacity="0.55"/><rect x="62" y="0" width="5" height="96" fill="#e9dcc0" opacity="0.5"/>' +
      '<rect x="0" y="12" width="96" height="3" fill="#1d2a22" opacity="0.5"/><rect x="12" y="0" width="3" height="96" fill="#1d2a22" opacity="0.45"/>' +
      '</pattern>' +
      '<path id="mapleLeaf" d="M0,22 L-2,10 C-10,14 -16,12 -22,14 C-19,8 -22,4 -26,-2 C-20,-2 -16,-6 -16,-10 C-12,-6 -9,-6 -7,-8 C-10,-16 -9,-22 -6,-28 C-3,-24 0,-30 0,-34 C0,-30 3,-24 6,-28 C9,-22 10,-16 7,-8 C9,-6 12,-6 16,-10 C16,-6 20,-2 26,-2 C22,4 19,8 22,14 C16,12 10,14 2,10 Z"/>' +
      '</defs>';
  }

  // ---------- sky ----------
  function sky() {
    var rnd = rng(11), stars = '', tw = '';
    for (var i = 0; i < 110; i++) {
      var x = rnd() * 1920, y = 20 + Math.pow(rnd(), 1.4) * 430, r = 0.8 + rnd() * rnd() * 2.2;
      if (i % 9 === 0) tw += '<circle class="twinkle tw' + (i % 3) + '" cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r + 0.6) + '"/>';
      else stars += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r) + '"/>';
    }
    // Cassiopeia, the W that never sets over Millerton. A quiet discovery on clear nights.
    var cas = [[1222, 150], [1276, 204], [1333, 168], [1386, 212], [1446, 142]], cl = '', cs = '';
    for (i = 0; i < cas.length; i++) {
      var cx = cas[i][0], cy = cas[i][1];
      if (i) cl += '<line x1="' + cas[i - 1][0] + '" y1="' + cas[i - 1][1] + '" x2="' + cx + '" y2="' + cy + '"/>';
      cs += '<path d="M' + cx + ',' + (cy - 7) + 'L' + (cx + 1.6) + ',' + (cy - 1.6) + 'L' + (cx + 7) + ',' + cy + 'L' + (cx + 1.6) + ',' + (cy + 1.6) + 'L' + cx + ',' + (cy + 7) + 'L' + (cx - 1.6) + ',' + (cy + 1.6) + 'L' + (cx - 7) + ',' + cy + 'L' + (cx - 1.6) + ',' + (cy - 1.6) + 'Z"/>';
    }
    return '<rect id="skyRect" width="1920" height="1080" fill="url(#skyGrad)"/>' +
      '<g id="stars" opacity="0"><g fill="#fdf6e0">' + stars + '</g><g fill="#fffbea">' + tw + '</g>' +
      '<g id="constellation" opacity="0"><g stroke="#d9b866" stroke-width="1.4" stroke-dasharray="2 6" opacity="0.7">' + cl + '</g><g fill="#f6e3a6">' + cs + '</g></g></g>' +
      '<g id="moonG" opacity="0"><circle r="110" fill="url(#moonGlow)"/><circle r="34" fill="#3a4466" opacity="0.55"/><path id="moonLit" fill="#f3ecd6" d=""/></g>' +
      '<g id="sunG"><circle r="190" fill="url(#sunGlow)"/><circle id="sunDisc" r="44" fill="#fff3c8"/></g>';
  }

  function cloud(y, s, seed) {
    var rnd = rng(seed), c = '';
    var n = 5 + Math.floor(rnd() * 3);
    for (var i = 0; i < n; i++) {
      var cx = (i - n / 2) * 46 * s + rnd() * 20, cy = -rnd() * 30 * s - (i > 0 && i < n - 1 ? 18 * s : 0);
      c += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f((34 + rnd() * 30) * s) + '"/>';
    }
    c += '<ellipse cx="0" cy="' + f(14 * s) + '" rx="' + f(n * 30 * s) + '" ry="' + f(22 * s) + '"/>';
    return '<g transform="translate(0,' + y + ')">' + c + '</g>';
  }

  function clouds() {
    // Each cloud drifts left to right on its own slow loop (css: .drift).
    var list = [[120, 'cl-a', 0.9], [210, 'cl-b', 1.2], [90, 'cl-c', 0.7], [290, 'cl-d', 1.4], [170, 'cl-e', 1.0], [250, 'cl-f', 0.8], [140, 'cl-g', 1.1]];
    var out = '';
    for (var i = 0; i < list.length; i++) {
      out += '<g class="cloud ' + list[i][1] + '"><g class="drift d' + i + '">' + cloud(list[i][0], list[i][2], 30 + i) + '</g></g>';
    }
    var deck = '', rnd = rng(77);
    for (i = 0; i < 16; i++) deck += '<circle cx="' + f(i * 130 + rnd() * 40) + '" cy="' + f(250 + rnd() * 60) + '" r="' + f(90 + rnd() * 50) + '"/>';
    return '<g id="overcast" opacity="0"><rect width="1920" height="260"/>' + deck + '</g>' +
      '<g id="clouds" fill="#ffffff">' + out + '</g>';
  }

  // ---------- countryside ----------
  function tree(x, y, s, seed, crownCls) {
    var rnd = rng(seed);
    var trunk = '<path class="trunk" d="M' + f(x - 2 * s) + ',' + f(y) + 'L' + f(x - 1 * s) + ',' + f(y - 18 * s) + 'L' + f(x + 1 * s) + ',' + f(y - 18 * s) + 'L' + f(x + 2 * s) + ',' + f(y) + 'Z"/>';
    var crown = '<g class="crown ' + (crownCls || 'crown1') + '">' +
      '<circle cx="' + f(x - 7 * s) + '" cy="' + f(y - 22 * s) + '" r="' + f(10 * s) + '"/>' +
      '<circle cx="' + f(x + 6 * s) + '" cy="' + f(y - 24 * s) + '" r="' + f(11 * s) + '"/>' +
      '<circle cx="' + f(x) + '" cy="' + f(y - 33 * s) + '" r="' + f(11 * s) + '"/></g>';
    var bare = '<path class="bare" stroke-width="' + f(Math.max(1, 1.3 * s)) + '" d="M' + f(x) + ',' + f(y - 14 * s) + 'L' + f(x - 10 * s) + ',' + f(y - 34 * s) +
      'M' + f(x) + ',' + f(y - 16 * s) + 'L' + f(x + 9 * s) + ',' + f(y - 36 * s) +
      'M' + f(x) + ',' + f(y - 18 * s) + 'L' + f(x + 1 * s) + ',' + f(y - 42 * s) +
      'M' + f(x - 5 * s) + ',' + f(y - 24 * s) + 'L' + f(x - 15 * s) + ',' + f(y - 28 * s) +
      'M' + f(x + 5 * s) + ',' + f(y - 26 * s) + 'L' + f(x + 15 * s) + ',' + f(y - 30 * s + rnd() * 4) +
      'M' + f(x - 6 * s) + ',' + f(y - 30 * s) + 'L' + f(x - 4 * s) + ',' + f(y - 40 * s) +
      'M' + f(x + 5 * s) + ',' + f(y - 32 * s) + 'L' + f(x + 12 * s) + ',' + f(y - 40 * s) + '"/>';
    return '<g>' + trunk + crown + bare + '</g>';
  }

  function evergreen(x, y, s) {
    var d = '', sn = '';
    for (var i = 0; i < 3; i++) {
      var w = (14 - i * 3.5) * s, top = y - (14 + i * 11) * s - 12 * s, base = y - i * 11 * s;
      d += 'M' + f(x - w) + ',' + f(base) + 'L' + f(x) + ',' + f(top) + 'L' + f(x + w) + ',' + f(base) + 'Z';
      sn += 'M' + f(x - w * 0.8) + ',' + f(base - 1) + 'L' + f(x - w * 0.2) + ',' + f(base - 4 * s) + 'L' + f(x + w * 0.7) + ',' + f(base - 1) + 'Z';
    }
    return '<path class="ever" d="' + d + '"/><path class="everSnow" d="' + sn + '"/><rect class="trunk" x="' + f(x - 1.5 * s) + '" y="' + f(y) + '" width="' + f(3 * s) + '" height="' + f(5 * s) + '"/>';
  }

  function woodedRidge(base, cls, seed, bump) {
    var rnd = rng(seed), d = 'M0,1080L0,' + f(base(0));
    for (var x = 0; x <= 1930; x += 16) {
      d += 'Q' + f(x + 8) + ',' + f(base(x + 8) - bump * (0.5 + rnd())) + ' ' + f(x + 16) + ',' + f(base(x + 16));
    }
    return '<path class="' + cls + '" d="' + d + 'L1920,1080Z"/>';
  }

  function hedge(x1, y1, x2, y2, seed, size) {
    var rnd = rng(seed), out = '', n = Math.max(3, Math.round(Math.abs(x2 - x1) / (size * 1.4)));
    for (var i = 0; i <= n; i++) {
      var t = i / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      out += '<ellipse cx="' + f(x) + '" cy="' + f(y - size * 0.4) + '" rx="' + f(size * (0.7 + rnd() * 0.5)) + '" ry="' + f(size * (0.45 + rnd() * 0.3)) + '"/>';
    }
    return '<g class="hedge">' + out + '</g>';
  }

  function barn(x, y) {
    // red barn with gambrel roof and a silo; windows glow at night
    return '<g class="barn">' +
      '<path class="barnWall" d="M' + x + ',' + y + 'L' + x + ',' + (y - 34) + 'L' + (x + 10) + ',' + (y - 50) + 'L' + (x + 35) + ',' + (y - 60) + 'L' + (x + 60) + ',' + (y - 50) + 'L' + (x + 70) + ',' + (y - 34) + 'L' + (x + 70) + ',' + y + 'Z"/>' +
      '<path class="barnRoof" d="M' + (x - 3) + ',' + (y - 33) + 'L' + (x + 9) + ',' + (y - 52) + 'L' + (x + 35) + ',' + (y - 63) + 'L' + (x + 61) + ',' + (y - 52) + 'L' + (x + 73) + ',' + (y - 33) + 'L' + (x + 69) + ',' + (y - 33) + 'L' + (x + 58) + ',' + (y - 49) + 'L' + (x + 35) + ',' + (y - 58) + 'L' + (x + 12) + ',' + (y - 49) + 'L' + (x + 1) + ',' + (y - 33) + 'Z"/>' +
      '<path d="M' + (x + 24) + ',' + y + 'L' + (x + 24) + ',' + (y - 22) + 'L' + (x + 46) + ',' + (y - 22) + 'L' + (x + 46) + ',' + y + 'M' + (x + 24) + ',' + (y - 22) + 'L' + (x + 46) + ',' + y + 'M' + (x + 46) + ',' + (y - 22) + 'L' + (x + 24) + ',' + y + '" stroke="#f2ead8" stroke-width="1.6" fill="none"/>' +
      '<rect class="win" x="' + (x + 31) + '" y="' + (y - 44) + '" width="8" height="7"/>' +
      '<rect class="silo" x="' + (x + 76) + '" y="' + (y - 72) + '" width="20" height="72"/>' +
      '<path class="siloTop" d="M' + (x + 75) + ',' + (y - 71) + 'Q' + (x + 86) + ',' + (y - 88) + ' ' + (x + 97) + ',' + (y - 71) + 'Z"/>' +
      '<path d="M' + (x + 76) + ',' + (y - 50) + 'h20M' + (x + 76) + ',' + (y - 30) + 'h20" stroke="#6d6a62" stroke-width="1" opacity="0.6"/>' +
      '</g>';
  }

  function house(x, y, w, h, wallCls) {
    return '<g><rect class="' + (wallCls || 'houseWall') + '" x="' + x + '" y="' + (y - h) + '" width="' + w + '" height="' + h + '"/>' +
      '<path class="roof" d="M' + (x - 3) + ',' + (y - h) + 'L' + (x + w / 2) + ',' + f(y - h - w * 0.42) + 'L' + (x + w + 3) + ',' + (y - h) + 'Z"/>' +
      '<rect class="win" x="' + f(x + w * 0.2) + '" y="' + f(y - h * 0.65) + '" width="' + f(w * 0.18) + '" height="' + f(h * 0.3) + '"/>' +
      '<rect class="win" x="' + f(x + w * 0.62) + '" y="' + f(y - h * 0.65) + '" width="' + f(w * 0.18) + '" height="' + f(h * 0.3) + '"/>' +
      '<rect class="chimney" x="' + f(x + w * 0.7) + '" y="' + f(y - h - w * 0.4) + '" width="4" height="' + f(w * 0.25) + '"/></g>';
  }

  function church(x, y) {
    return '<g class="church">' +
      '<rect class="houseWall" x="' + (x - 14) + '" y="' + (y - 22) + '" width="40" height="22"/>' +
      '<path class="roof" d="M' + (x - 16) + ',' + (y - 22) + 'L' + (x + 6) + ',' + (y - 36) + 'L' + (x + 28) + ',' + (y - 22) + 'Z"/>' +
      '<rect class="houseWall" x="' + (x - 8) + '" y="' + (y - 46) + '" width="14" height="26"/>' +
      '<path class="houseWall" d="M' + (x - 9) + ',' + (y - 46) + 'L' + (x - 1) + ',' + (y - 92) + 'L' + (x + 7) + ',' + (y - 46) + 'Z"/>' +
      '<path d="M' + (x - 1) + ',' + (y - 92) + 'v-9M' + (x - 4) + ',' + (y - 97) + 'h6" stroke="#c9a85a" stroke-width="1.4"/>' +
      '<rect class="win" x="' + (x - 3) + '" y="' + (y - 40) + '" width="4" height="7"/>' +
      '<rect class="win" x="' + (x + 12) + '" y="' + (y - 16) + '" width="4" height="8"/></g>';
  }

  function fence(x1, y1, x2, y2, n) {
    var d = 'M' + x1 + ',' + (y1 - 6) + 'L' + x2 + ',' + (y2 - 6) + 'M' + x1 + ',' + (y1 - 12) + 'L' + x2 + ',' + (y2 - 12);
    for (var i = 0; i <= n; i++) {
      var t = i / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      d += 'M' + f(x) + ',' + f(y) + 'L' + f(x) + ',' + f(y - 15);
    }
    return '<path class="fence" d="' + d + '"/>';
  }

  var RIDGE4 = 'M0,430 C200,382 330,396 470,374 C620,352 760,402 900,390 C1050,378 1180,342 1330,358 C1480,374 1600,332 1760,352 C1840,362 1900,372 1920,368 L1920,1080 L0,1080 Z';

  function land() {
    var out = '';
    // far ridges: the Berkshires and the Taconic range
    out += '<path class="ridge4" d="' + RIDGE4 + '"/>';
    out += '<path class="ridge3" d="M0,458 C150,432 280,442 400,422 C560,398 700,442 860,436 C1000,428 1100,408 1240,420 C1400,436 1520,414 1660,404 C1780,398 1860,422 1920,418 L1920,1080 L0,1080 Z"/>';
    out += woodedRidge(function (x) { return 476 + 16 * Math.sin(x / 260) + 10 * Math.sin(x / 97 + 1); }, 'ridge2', 5, 9);
    // valley floor and fields
    out += '<path class="field1" d="M0,522 C200,506 420,516 640,502 C860,488 1080,512 1300,502 C1520,492 1720,508 1920,498 L1920,1080 L0,1080 Z"/>';
    out += '<path class="field2" d="M60,540 C200,528 360,534 520,526 L600,560 C420,572 240,574 40,580 Z"/>';
    out += '<path class="field3" d="M660,522 C780,516 900,520 1000,516 L1060,548 C930,556 800,558 700,560 Z"/>';
    out += '<path class="field2" d="M1240,514 C1360,508 1480,512 1560,506 L1620,540 C1500,548 1380,550 1270,552 Z"/>';
    out += '<path class="field3" d="M1660,512 C1760,506 1860,504 1920,502 L1920,546 C1840,550 1760,552 1700,554 Z"/>';
    out += '<path class="field3" d="M120,600 C380,588 640,590 900,582 L960,640 C640,650 340,656 80,662 Z"/>';
    out += '<path class="field2" d="M1000,580 C1220,570 1440,572 1700,562 L1760,624 C1500,634 1260,640 1040,640 Z"/>';
    // hedgerows and tree lines
    out += hedge(40, 582, 600, 560, 1, 7) + hedge(600, 562, 700, 560, 2, 6) + hedge(1060, 550, 1270, 553, 3, 6) + hedge(1620, 541, 1700, 555, 4, 6);
    out += hedge(80, 664, 960, 642, 5, 9) + hedge(1040, 642, 1760, 626, 6, 9) + hedge(520, 527, 660, 523, 7, 5);
    var rnd = rng(19), trees = '', tx, ty, i;
    for (i = 0; i < 26; i++) {
      tx = 30 + i * 74 + rnd() * 30; ty = 522 - Math.sin(tx / 300) * 6 + rnd() * 8;
      if (tx > 1020 && tx < 1240) continue; // keep the village clear
      if (tx > 1450 && tx < 1660) continue; // and the farm
      if (rnd() < 0.35) trees += evergreen(tx, ty, 0.8 + rnd() * 0.3);
      else trees += tree(tx, ty, 0.7 + rnd() * 0.3, 100 + i, 'crown' + (1 + (i % 3)));
    }
    for (i = 0; i < 12; i++) {
      tx = 60 + i * 160 + rnd() * 60; ty = 600 + rnd() * 30;
      if (rnd() < 0.4) trees += evergreen(tx, ty, 1.2 + rnd() * 0.3);
      else trees += tree(tx, ty, 1.1 + rnd() * 0.4, 200 + i, 'crown' + (1 + (i % 3)));
    }
    out += trees;
    // the village: a white church steeple and a few houses
    out += '<g id="village">' + house(1050, 522, 26, 16) + house(1084, 524, 22, 14, 'houseWall2') + church(1130, 524) + house(1170, 522, 24, 15) + house(1206, 526, 20, 13, 'houseWall2') + '</g>';
    // the farm: farmhouse, red barn and silo
    out += house(1470, 552, 34, 22) + barn(1540, 560);
    out += fence(1430, 590, 1700, 584, 14) + fence(200, 612, 700, 604, 18);
    // near meadow behind the railing
    out += '<path class="near" d="M0,646 C400,626 900,656 1300,636 C1600,622 1800,634 1920,626 L1920,1080 L0,1080 Z"/>';
    out += fence(980, 720, 1900, 700, 22);
    // a big maple and two spruces just beyond the porch
    out += '<g transform="translate(1300,700) scale(3.2) translate(-1300,-700)">' + evergreen(1300, 700, 1) + '</g>';
    out += '<g transform="translate(1760,700) scale(3.8) translate(-1760,-700)">' + evergreen(1760, 700, 1) + '</g>';
    out += '<g transform="translate(1110,706) scale(2.6) translate(-1110,-706)">' + evergreen(1110, 706, 1) + '</g>';
    // window glow halos (opacity follows the dark)
    var halos = '<g id="winHalos" opacity="0">' +
      '<circle cx="1066" cy="512" r="22" fill="url(#winGlow)"/><circle cx="1130" cy="500" r="20" fill="url(#winGlow)"/>' +
      '<circle cx="1187" cy="512" r="20" fill="url(#winGlow)"/><circle cx="1487" cy="540" r="24" fill="url(#winGlow)"/><circle cx="1575" cy="514" r="20" fill="url(#winGlow)"/></g>';
    return '<g id="land">' + out + halos + '</g>';
  }

  function mist() {
    return '<g id="mist" opacity="0">' +
      '<g class="mistband m1"><rect x="-300" y="452" width="2600" height="90" fill="url(#mistGrad)"/></g>' +
      '<g class="mistband m2"><rect x="-300" y="500" width="2600" height="120" fill="url(#mistGrad)"/></g>' +
      '<g class="mistband m3"><rect x="-300" y="588" width="2600" height="130" fill="url(#mistGrad)" opacity="0.8"/></g></g>';
  }

  // ---------- porch ----------
  function porch() {
    var o = '';
    // floor boards in perspective
    o += '<rect x="0" y="886" width="1920" height="194" fill="url(#floorGrad)"/>';
    var lines = '';
    for (var i = -14; i <= 14; i++) {
      var xb = 960 + i * 128, xt = 960 + i * 128 * 0.78;
      lines += 'M' + f(xt) + ',886L' + f(xb) + ',1080';
    }
    o += '<path d="' + lines + '" stroke="#3b2617" stroke-width="2.4" opacity="0.6"/>';
    o += '<path d="M0,940h1920M0,1010h1920" stroke="#3b2617" stroke-width="1.2" opacity="0.25"/>';
    // railing: pickets, bottom rail, rail and cap
    var pick = '';
    for (var x = 96; x < 1920; x += 80) {
      if (x > 850 && x < 975) continue;
      pick += '<rect x="' + x + '" y="626" width="32" height="248" fill="url(#picketGrad)"/>';
      pick += '<rect x="' + x + '" y="626" width="32" height="10" fill="#000" opacity="0.25"/>';
    }
    o += '<g id="railing">' + pick +
      '<rect x="0" y="864" width="1920" height="26" fill="url(#railGrad)"/>' +
      '<rect x="0" y="600" width="1920" height="28" fill="url(#railGrad)"/>' +
      '<rect x="0" y="584" width="1920" height="18" fill="#9a7250"/>' +
      '<rect x="0" y="600" width="1920" height="4" fill="#3a2414" opacity="0.5"/></g>';
    // snow drift on the floor along the railing
    o += '<path class="snowThin" d="M0,890 C300,880 600,892 960,884 C1300,878 1600,892 1920,882 L1920,900 L0,900Z"/>';
    // posts, knee brace and beam
    o += '<rect x="0" y="0" width="66" height="1080" fill="url(#postGrad)"/>';
    o += '<rect x="880" y="0" width="74" height="956" fill="url(#postGrad)"/>';
    o += '<path d="M954,170 L1090,54 L1112,54 L954,196 Z" fill="#6a4830"/><path d="M954,196 L1112,54 L1112,62 L958,200Z" fill="#3c2617"/>';
    o += '<rect x="0" y="0" width="1920" height="58" fill="url(#beamGrad)"/>';
    o += '<rect x="0" y="58" width="1920" height="8" fill="#2a1a0f" opacity="0.55"/>';
    o += '<path d="M20,80 C26,300 18,520 24,760M44,120 C48,360 40,600 46,980M902,80 C906,320 900,560 906,900M930,140 C934,380 926,620 932,940" stroke="#3a2414" stroke-width="1.5" opacity="0.35" fill="none"/>';
    return o;
  }

  function blanket() {
    var edge = 'M-30,812 C120,782 300,796 480,808 C640,820 800,812 922,842 C952,900 946,990 962,1080 L-30,1080 Z';
    return '<g id="blanket">' +
      '<path d="' + edge + '" fill="url(#plaid)"/><path d="' + edge + '" fill="url(#blanketShade)"/>' +
      '<path d="M922,842 C940,900 930,990 946,1080" stroke="#4a1414" stroke-width="10" opacity="0.45" fill="none"/>' +
      '<path d="M640,1080 C660,1020 700,990 760,960" stroke="#3a0f0f" stroke-width="6" opacity="0.3" fill="none"/>' +
      '<path d="M-30,812 C120,782 300,796 480,808 C640,820 800,812 922,842" stroke="#e9dcc0" stroke-width="3" opacity="0.35" fill="none"/></g>';
  }

  function lantern() {
    return '<g id="lantern">' +
      '<path d="M66,96 C120,96 170,92 214,92 C232,92 238,76 226,70 C216,66 210,76 218,80" stroke="#1d1612" stroke-width="7" fill="none" stroke-linecap="round"/>' +
      '<path d="M66,128 C100,124 120,110 132,96" stroke="#1d1612" stroke-width="5" fill="none"/>' +
      '<path d="M206,92 v22" stroke="#1d1612" stroke-width="4"/>' +
      '<path d="M176,128 L206,110 L236,128 Z" fill="#231a14"/>' +
      '<rect x="178" y="128" width="56" height="10" fill="#2b2019"/>' +
      '<g id="lanternLight"><rect x="182" y="138" width="48" height="92" fill="#f7cf7a"/>' +
      '<path class="flame" d="M206,168 C198,182 200,196 206,200 C212,196 214,182 206,168Z" fill="#fff1c4"/></g>' +
      '<rect id="lanternDark" x="182" y="138" width="48" height="92" fill="#3d3a35" opacity="0.55"/>' +
      '<path d="M182,138 v92 M230,138 v92 M206,138 v92 M182,184 h48" stroke="#231a14" stroke-width="4"/>' +
      '<rect x="174" y="230" width="64" height="12" fill="#2b2019"/>' +
      '<path d="M190,242 h32 l-6,12 h-20 z" fill="#231a14"/>' +
      '<path class="snowThin" d="M172,128 C186,112 200,106 206,108 C214,108 228,114 240,128 C226,124 190,124 172,128Z"/></g>';
  }

  function bell() {
    // brass bell on an iron bracket with a paper tag; tap it to send a cardinal
    return '<g id="bell" class="hot" role="button" aria-label="Send a cardinal" transform="translate(0,-36)">' +
      '<rect x="680" y="126" width="210" height="250" fill="transparent"/>' +
      '<path d="M880,150 C840,150 810,150 792,150 C778,150 774,136 786,132 C794,130 798,138 792,142" stroke="#1d1612" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<path d="M790,150 v32" stroke="#1d1612" stroke-width="3"/>' +
      '<g class="bellSwing">' +
      '<path d="M756,258 C760,212 772,184 790,180 C808,184 820,212 824,258 Q790,268 756,258Z" fill="url(#brassGrad)"/>' +
      '<path d="M752,256 Q790,270 828,256 L830,264 Q790,280 750,264Z" fill="#8a6a2c"/>' +
      '<path d="M770,236 C772,212 780,194 790,190" stroke="#fff3c8" stroke-width="3" opacity="0.55" fill="none"/>' +
      '<circle cx="790" cy="276" r="7" fill="#6b4f1c"/>' +
      '<path d="M790,283 v26" stroke="#7a5a3a" stroke-width="2"/>' +
      '<g transform="rotate(-4 790 334)"><rect x="704" y="310" width="172" height="48" rx="6" fill="#f3ead4" stroke="#b9a274" stroke-width="1.5"/>' +
      '<circle cx="790" cy="317" r="3" fill="#7a5a3a"/>' +
      '<text x="790" y="345" text-anchor="middle" class="tagText">Send a cardinal</text></g>' +
      '</g>' +
      '<path class="snowThin" d="M768,186 C778,172 802,172 812,186 C800,180 780,180 768,186Z"/></g>';
  }

  function letterbox() {
    // a tin letterbox on the middle post; letters peek out when there are earlier letters
    return '<g id="letterbox" class="hot" role="button" aria-label="Earlier letters">' +
      '<rect x="836" y="626" width="164" height="200" fill="transparent"/>' +
      '<g id="mailLetters"><rect x="868" y="618" width="58" height="40" fill="#f3ead4" transform="rotate(-8 897 638)" stroke="#bfae88"/>' +
      '<rect x="890" y="622" width="58" height="36" fill="#efe1c4" transform="rotate(6 919 640)" stroke="#bfae88"/>' +
      '<circle cx="920" cy="640" r="6" fill="#9b1c22"/></g>' +
      '<path d="M856,670 Q918,646 980,670 L980,800 Q918,812 856,800 Z" fill="#24402f"/>' +
      '<path d="M852,672 Q918,640 984,672 L984,684 Q918,656 852,684 Z" fill="#1b3024"/>' +
      '<path d="M856,670 Q918,646 980,670" stroke="#c39a4c" stroke-width="4" fill="none"/>' +
      '<rect x="868" y="700" width="100" height="36" rx="3" fill="url(#brassGrad)"/>' +
      '<text x="918" y="725" text-anchor="middle" class="plateText">LETTERS</text>' +
      '<path d="M872,760 h92" stroke="#c39a4c" stroke-width="2" opacity="0.7"/>' +
      '<path d="M856,800 Q918,812 980,800" stroke="#c39a4c" stroke-width="3" fill="none"/>' +
      '<path class="snowThin" d="M852,670 Q918,636 984,670 Q918,650 852,670Z"/></g>';
  }

  function snowStrip(top, h) {
    var d = 'M' + pt(top[0]);
    for (var i = 1; i < top.length; i++) d += 'L' + pt(top[i]);
    for (i = top.length - 1; i >= 0; i--) d += 'L' + f(top[i][0]) + ',' + f(top[i][1] - h * (0.6 + 0.4 * Math.sin(i)));
    return '<path d="' + d + 'Z"/>';
  }

  function branch() {
    var center = [[1960, 150], [1800, 176], [1650, 202], [1520, 230], [1400, 250], [1280, 268], [1170, 276]];
    var subs = [
      [[1652, 202], [1610, 270], [1572, 326]], [[1460, 240], [1420, 170], [1388, 120]],
      [[1300, 264], [1250, 320], [1216, 352]], [[1800, 176], [1770, 110], [1748, 80]], [[1560, 222], [1520, 160], [1500, 128]]
    ];
    function taper(c, w0, w1) {
      var sp = spline(c, false, 20), left = [], right = [];
      for (var i = 0; i < sp.length; i++) {
        var a = sp[Math.max(0, i - 1)], b = sp[Math.min(sp.length - 1, i + 1)];
        var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
        var w = (w0 + (w1 - w0) * i / (sp.length - 1)) / 2;
        left.push([sp[i][0] - dy / l * w, sp[i][1] + dx / l * w]);
        right.push([sp[i][0] + dy / l * w, sp[i][1] - dx / l * w]);
      }
      var d = 'M' + pt(left[0]);
      for (i = 1; i < left.length; i++) d += 'L' + pt(left[i]);
      for (i = right.length - 1; i >= 0; i--) d += 'L' + pt(right[i]);
      // the upper edge is whichever side has the smaller y on average
      var ly = 0, ry = 0;
      for (i = 0; i < left.length; i++) { ly += left[i][1]; ry += right[i][1]; }
      return { d: d + 'Z', top: ly < ry ? left : right, sp: sp };
    }
    var wood = '', snow = '', tips = [], i;
    var main = taper(center, 30, 6);
    wood += '<path d="' + main.d + '" fill="#3b2a1f"/>';
    snow += snowStrip(main.top, 8);
    for (i = 0; i < subs.length; i++) {
      var s = taper(subs[i], 10, 3);
      wood += '<path d="' + s.d + '" fill="#3b2a1f"/>';
      snow += snowStrip(s.top, 4);
      tips = tips.concat(s.sp);
    }
    tips = tips.concat(main.sp.slice(4));
    var rnd = rng(55), leaves = '', buds = '';
    for (i = 0; i < tips.length; i++) {
      var p = tips[i];
      for (var k = 0; k < 2; k++) {
        var x = p[0] + (rnd() - 0.5) * 70, y = p[1] + 10 + rnd() * 50, rot = (rnd() - 0.5) * 80;
        var sc = 0.9 + rnd() * 0.7, cls = 'leaf' + ['A', 'B', 'C'][Math.floor(rnd() * 3)];
        leaves += '<use href="#mapleLeaf" class="' + cls + '" transform="translate(' + f(x) + ',' + f(y) + ') rotate(' + f(rot) + ') scale(' + f(sc) + ')"/>';
        if (k === 0 && i % 2 === 0) {
          buds += '<use href="#mapleLeaf" class="budLeaf" transform="translate(' + f(x) + ',' + f(y - 8) + ') rotate(' + f(rot) + ') scale(' + f(sc * 0.42) + ')"/>';
          buds += '<g class="blossom"><circle cx="' + f(x + 8) + '" cy="' + f(y - 18) + '" r="4.5"/><circle cx="' + f(x + 15) + '" cy="' + f(y - 13) + '" r="3.5"/><circle cx="' + f(x + 4) + '" cy="' + f(y - 10) + '" r="3.2"/></g>';
        }
      }
    }
    return '<g id="branch"><g class="sway">' + withTint(wood + '<g class="leaves">' + leaves + '</g><g class="buds">' + buds + '</g>' +
      '<g class="snowThin">' + snow + '</g>') + '</g></g>';
  }

  function snowCaps() {
    // two layers: thin shows first, thick joins as snow keeps falling (scene.js sets opacity)
    var rnd = rng(9), thin = 'M0,586', thick = 'M0,586';
    for (var x = 0; x < 1920; x += 40) {
      thin += 'Q' + (x + 20) + ',' + f(574 - rnd() * 5) + ' ' + (x + 40) + ',' + f(578 - rnd() * 3);
      thick += 'Q' + (x + 20) + ',' + f(556 - rnd() * 8) + ' ' + (x + 40) + ',' + f(562 - rnd() * 5);
    }
    thin += 'L1920,590 L0,590Z'; thick += 'L1920,590 L0,590Z';
    return '<path class="snowThin" d="' + thin + '"/><path class="snowThick" d="' + thick + '"/>' +
      '<path class="snowThin" d="M0,864 Q480,856 960,862 T1920,860 L1920,868 L0,868Z"/>';
  }

  // ---------- night light for things in front of the sky ----------
  // A flat copy of a drawing in one colour. scene.js sets its colour and opacity
  // (--tint, --tint-op) so the porch, Yeti and the cardinal take the light of the hour
  // without a full-screen overlay darkening the sky behind them.
  function tintCopy(markup) {
    var m = markup
      .replace(/<g id="lanternLight">[\s\S]*?<\/g>/, '')
      .replace(/<rect id="lanternDark"[^>]*\/>/, '')
      .replace(/<path[^>]*fill="none"[^>]*\/>/g, '')
      .replace(/<rect[^>]*fill="transparent"[^>]*\/>/g, '')
      .replace(/<path[^>]*class="yStroke"[^>]*\/>/g, '')
      .replace(/\sid="[^"]*"/g, '')
      .replace(/\srole="[^"]*"/g, '').replace(/\saria-label="[^"]*"/g, '');
    return '<g class="tintCopy" pointer-events="none">' + m + '</g>';
  }
  function withTint(markup) { return markup + tintCopy(markup); }

  // ---------- Yeti, the Great Pyrenees ----------
  // Shrink an outline toward its centre (for layered fur: darker outer coat, lighter inner coat)
  function inset(pts, k, dx, dy) {
    var cx = 0, cy = 0, i;
    for (i = 0; i < pts.length; i++) { cx += pts[i][0]; cy += pts[i][1]; }
    cx /= pts.length; cy /= pts.length;
    var out = [];
    for (i = 0; i < pts.length; i++) out.push([cx + (pts[i][0] - cx) * k + (dx || 0), cy + (pts[i][1] - cy) * k + (dy || 0)]);
    return out;
  }

  // Two-layer coat: a shaded outer layer with longer tufts, a lighter inner layer on top
  function coat(pts, amp, seed, outerFill, innerFill, k, lean) {
    return '<path d="' + fur(pts, amp, amp * 1.25, seed, lean) + '" fill="' + outerFill + '"/>' +
      '<path d="' + fur(inset(pts, k || 0.95, 0, -4), amp * 0.65, amp, seed + 50, lean) + '" fill="' + innerFill + '"/>';
  }

  function yeti() {
    var tail = [[24, 870], [60, 806], [140, 770], [230, 786], [262, 846], [214, 902], [116, 924], [36, 910]];
    var body = [[96, 800], [118, 700], [196, 632], [318, 600], [440, 584], [548, 600], [614, 700], [634, 840], [566, 940], [300, 952], [128, 938], [76, 872]];
    var ruff = [[446, 500], [576, 520], [660, 612], [680, 730], [656, 838], [584, 868], [500, 800], [436, 650]];
    var farLeg = [[540, 800], [650, 812], [730, 818], [776, 824], [796, 848], [776, 874], [700, 872], [600, 866], [540, 856]];
    var nearLeg = [[514, 846], [640, 856], [744, 862], [806, 868], [828, 896], [810, 932], [744, 938], [620, 938], [514, 932]];
    var hindPaw = [[330, 904], [412, 898], [456, 914], [452, 942], [402, 950], [336, 946]];
    var neck = [[452, 450], [560, 430], [640, 470], [652, 580], [560, 640], [460, 610]];
    var head = [[462, 450], [496, 366], [590, 334], [668, 360], [730, 380], [782, 396], [802, 420], [796, 450], [758, 472], [716, 496], [660, 530], [600, 562], [520, 568], [466, 522]];
    var ear = [[548, 372], [610, 382], [620, 430], [598, 488], [568, 496], [544, 448]];
    var muzzle = 'M668,362 C706,370 748,384 780,396 C800,406 806,432 794,452 C774,472 738,484 708,490 C684,490 664,476 656,452 C650,422 656,386 668,362Z';
    var o = '';
    o += '<ellipse cx="430" cy="946" rx="430" ry="26" fill="#2a0d0d" opacity="0.35"/>';
    o += '<g id="yBody">';
    var b = '';
    b += coat(tail, 12, 1, '#ddd2bf', '#f4eee3', 0.9, 1.1);
    b += coat(body, 11, 2, '#d9cdb8', 'url(#bodyFur)', 0.96, 0.9);
    // soft modelling: belly shadow, haunch fold, light along the back
    b += '<path d="M128,904 C230,932 430,938 566,928 C520,950 260,956 128,936Z" fill="#b9a98f" opacity="0.5"/>';
    b += '<ellipse cx="290" cy="800" rx="150" ry="110" fill="#d9cdb8" opacity="0.28"/><ellipse cx="270" cy="780" rx="120" ry="80" fill="#fffdf8" opacity="0.35"/>';
    b += '<path d="M220,628 C320,602 420,590 500,592" stroke="#ffffff" stroke-width="18" fill="none" opacity="0.55" stroke-linecap="round"/>';
    b += furStrokes(inset(body, 0.85), 48, 4, 'yStroke', 135, 22);
    b += coat(hindPaw, 5, 5, '#d6cab4', '#f1eadc', 0.9, 0.3) + '<path d="M424,922 v20 M440,920 v22" stroke="#c9baa0" stroke-width="2.5"/>';
    b += coat(farLeg, 6, 6, '#cfc2aa', '#e6dcc9', 0.93, 0.5);
    b += '<path d="M756,850 v20 M774,848 v22" stroke="#bfae92" stroke-width="2.5"/>';
    b += coat(nearLeg, 7, 7, '#d6cab4', 'url(#bodyFur)', 0.94, 0.5);
    b += '<path d="M786,900 v28 M804,898 v30 M768,904 v28" stroke="#c4b59b" stroke-width="2.6"/>';
    b += coat(ruff, 12, 8, '#ddd2bf', 'url(#ruffFur)', 0.93, 0.9);
    b += furStrokes(inset(ruff, 0.8), 24, 9, 'yStroke', 105, 22);
    o += b + tintCopy(b);
    o += '</g>';
    // head: outer group breathes, inner group takes the pose (asleep / resting / alert / watching)
    o += '<g id="yHeadBreath"><g id="yHead">';
    var h = '';
    h += coat(neck, 12, 10, '#ddd2bf', '#f6f1e7', 0.92, 0.9);
    h += coat(head, 6, 11, '#e0d5c1', 'url(#headFur)', 0.97, 0.6);
    h += '<path d="' + muzzle + '" fill="#fbf8f3"/>';
    h += '<path d="M668,364 C688,380 694,408 688,436" stroke="#e2d7c4" stroke-width="7" fill="none" opacity="0.8"/>';
    h += '<path d="M708,490 C684,490 664,476 656,452 C672,470 698,478 736,478 Z" fill="#ddd2bf"/>';
    h += '<path d="M600,540 C640,526 670,508 690,494" stroke="#d6c9b2" stroke-width="8" fill="none" opacity="0.6" stroke-linecap="round"/>';
    h += '<path d="M610,394 Q636,376 668,388" stroke="#d8ccb6" stroke-width="7" fill="none" opacity="0.8" stroke-linecap="round"/>';
    // the eye (open) and the closed eye for sleep
    h += '<g id="yEyeOpen"><g class="yLid">' +
      '<path d="M624,406 Q642,390 664,400 Q648,416 624,406Z" fill="#2a1a10"/>' +
      '<path d="M621,406 Q642,388 667,400" stroke="#120a06" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<path d="M624,407 Q646,418 664,401" stroke="#3b2a1e" stroke-width="2.4" fill="none"/>' +
      '<circle cx="651" cy="400" r="2.8" fill="#fff8e8"/></g></g>';
    h += '<path id="yEyeShut" d="M622,408 Q644,420 666,404" stroke="#2e2016" stroke-width="4" fill="none" stroke-linecap="round" opacity="0"/>';
    // nose and mouth
    h += '<path d="M772,412 Q780,398 798,402 Q810,414 804,432 Q792,444 776,438 Q766,428 772,412Z" fill="#1b1714"/>';
    h += '<path d="M778,408 Q788,402 796,406" stroke="#6a6058" stroke-width="2.2" fill="none"/>';
    h += '<path d="M796,450 Q782,466 754,474 Q734,479 714,478" stroke="#2f241d" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
    h += '<g fill="#cbbfa9"><circle cx="748" cy="444" r="1.7"/><circle cx="736" cy="452" r="1.7"/><circle cx="758" cy="456" r="1.7"/><circle cx="744" cy="460" r="1.7"/></g>';
    o += h + tintCopy(h);
    // V-shaped drop ear with a biscuit tint (the badger marking); it can lift and flick
    var e = coat(ear, 4, 12, '#c9ad85', 'url(#earFur)', 0.9, 0.6) +
      '<path d="M574,406 C590,430 594,460 586,486" stroke="#b39876" stroke-width="3" fill="none" opacity="0.55"/>';
    o += '<g id="yEar">' + e + tintCopy(e) + '</g>';
    o += '</g></g>';
    return '<g id="yeti">' + o + '</g>';
  }

  // ---------- the cardinal (drawn facing left, feet at 0,0) ----------
  function cardinalBody() {
    return '' +
      '<g class="cWingFar"><path d="M-4,-42 C-2,-82 16,-118 46,-132 C42,-112 48,-92 38,-64 C30,-50 14,-42 -4,-42Z" fill="#8c161c"/></g>' +
      '<path d="M14,-22 C40,-14 70,4 94,20 L88,28 C64,18 36,6 8,-8 Z" fill="#951b21"/>' +
      '<path d="M30,-12 L86,22 M24,-8 L80,26" stroke="#6e1015" stroke-width="1.4" opacity="0.7"/>' +
      '<path d="M-24,-44 C-30,-30 -24,-12 -8,-6 C8,0 26,-6 32,-18 C36,-28 30,-40 16,-46 C2,-52 -16,-52 -24,-44 Z" fill="#c8222b"/>' +
      '<path d="M-22,-30 C-18,-16 -6,-8 8,-8 C-4,-14 -12,-22 -16,-34Z" fill="#dd3d36" opacity="0.8"/>' +
      '<path d="M-38,-58 C-38,-70 -30,-80 -18,-82 C-24,-74 -22,-68 -14,-62 C-6,-56 -6,-46 -14,-40 C-24,-36 -36,-44 -38,-58Z" fill="#c8222b"/>' +
      '<path d="M-30,-70 C-26,-84 -16,-94 -2,-98 C-8,-88 -8,-78 -2,-66 L-14,-62Z" fill="#c8222b"/>' +
      '<path d="M-28,-74 C-22,-84 -14,-90 -6,-94" stroke="#e4473f" stroke-width="2" fill="none" opacity="0.8"/>' +
      '<path d="M-46,-56 C-42,-64 -34,-64 -29,-59 C-27,-52 -30,-44 -36,-40 C-40,-44 -44,-50 -46,-56Z" fill="#1d0f10"/>' +
      '<path d="M-38,-62 L-55,-54 L-38,-46 Q-35,-54 -38,-62Z" fill="#e4632c"/>' +
      '<path d="M-55,-54 L-38,-54" stroke="#9c3b16" stroke-width="1.2"/>' +
      '<circle cx="-31" cy="-58" r="2.8" fill="#050303"/><circle cx="-30.2" cy="-58.8" r="0.9" fill="#fff"/>' +
      '<g class="cWingFold"><path d="M-12,-42 C6,-48 26,-38 38,-18 C42,-10 30,-6 22,-10 C10,-16 -2,-26 -12,-42Z" fill="#a51b22"/>' +
      '<path d="M0,-38 C12,-34 24,-26 32,-16 M-4,-32 C8,-26 18,-18 26,-11 M6,-42 C18,-38 28,-30 36,-20" stroke="#741015" stroke-width="1.6" fill="none"/></g>' +
      '<g class="cWingNear"><path d="M-8,-40 C-14,-84 4,-124 36,-140 C30,-118 38,-98 28,-68 C22,-52 8,-42 -8,-40Z" fill="#b81d25"/>' +
      '<path d="M-2,-60 C4,-90 18,-116 34,-132 M6,-52 C14,-80 24,-104 34,-118 M14,-48 C22,-70 28,-88 32,-100" stroke="#7a1117" stroke-width="1.8" fill="none"/></g>' +
      '<path class="cLegs" d="M-6,-8 L-8,0 M6,-8 L6,0 M-14,0 h12 M0,0 h12" stroke="#5a3326" stroke-width="2.6" stroke-linecap="round"/>';
  }

  function envelope(cls) {
    return '<g class="' + cls + '"><rect x="-22" y="-14" width="44" height="28" rx="2" fill="#f5ecd6" stroke="#b9a274" stroke-width="1.4"/>' +
      '<path d="M-22,-14 L0,4 L22,-14" stroke="#b9a274" stroke-width="1.4" fill="none"/>' +
      '<circle cx="0" cy="3" r="5.5" fill="#9b1c22"/><circle cx="0" cy="3" r="2.5" fill="#c0393e"/></g>';
  }

  function cardinal() {
    return '<g id="cardinal" class="hot" role="button" aria-label="Open the letter" opacity="0" transform="translate(2100,200) scale(1.45)">' +
      '<g id="cBird" class="perched">' + withTint(cardinalBody()) +
      '<g id="cCarry" transform="translate(-60,-50) rotate(-12) scale(0.7)">' + envelope('envBeak') + '</g></g>' +
      '<rect x="-80" y="-150" width="190" height="170" fill="transparent"/></g>';
  }

  function railEnvelope() {
    return '<g id="railEnvelope" opacity="0" transform="translate(1262,574) rotate(-6)">' + envelope('envRail') + '</g>';
  }

  // ---------- full scene ----------
  function buildScene(svg) {
    var clips = '<defs><clipPath id="landClip"><path d="' + RIDGE4 + '"/></clipPath>' +
      '<clipPath id="porchClip"><rect x="0" y="0" width="1920" height="66"/><rect x="0" y="0" width="66" height="1080"/>' +
      '<rect x="880" y="0" width="74" height="956"/><path d="M954,170 L1090,54 L1112,54 L1112,62 L958,200 Z"/>' +
      '<rect x="0" y="584" width="1920" height="496"/></clipPath></defs>';
    svg.innerHTML = defs() + clips +
      '<g id="skyLayer">' + sky() + clouds() + '</g>' +
      land() + mist() +
      '<rect id="landTint" width="1920" height="1080" fill="#0a1636" opacity="0" clip-path="url(#landClip)"/>' +
      '<g id="porch">' + porch() + withTint(snowCaps()) + withTint(lantern()) + withTint(bell()) + letterbox() + blanket() + '</g>' +
      '<rect id="porchTint" width="1920" height="1080" fill="#0a1636" opacity="0" pointer-events="none" clip-path="url(#porchClip)"/>' +
      branch() + yeti() + railEnvelope() + cardinal() +
      '<g id="lampGlowG" opacity="0" pointer-events="none"><circle class="lampFlicker" cx="206" cy="184" r="300" fill="url(#lampGlow)"/>' +
      '<ellipse cx="420" cy="560" rx="560" ry="420" fill="url(#lampGlow)" opacity="0.45"/></g>';
  }

  // ---------- icons for panels, ticket and phone ----------
  var icons = {
    sunFace: function (size) {
      var rays = '';
      for (var i = 0; i < 24; i++) {
        var a = i * 15 * Math.PI / 180, r1 = 34, r2 = i % 2 ? 50 : 62;
        var x1 = Math.cos(a) * r1, y1 = Math.sin(a) * r1, x2 = Math.cos(a) * r2, y2 = Math.sin(a) * r2;
        var px = -Math.sin(a) * 4, py = Math.cos(a) * 4;
        rays += 'M' + f(x1 + px) + ',' + f(y1 + py) + 'L' + f(x2) + ',' + f(y2) + 'L' + f(x1 - px) + ',' + f(y1 - py) + 'Z';
      }
      return '<svg viewBox="-66 -66 132 132" width="' + size + '" height="' + size + '" aria-hidden="true">' +
        '<path d="' + rays + '" fill="#d9b25e" stroke="#a9843a" stroke-width="0.8"/>' +
        '<circle r="32" fill="#e3c06f" stroke="#a9843a" stroke-width="1.5"/>' +
        '<path d="M-16,-6 Q-10,-11 -4,-6 M4,-6 Q10,-11 16,-6" stroke="#6b4f1c" stroke-width="2" fill="none"/>' +
        '<path d="M0,-4 Q3,6 -1,9" stroke="#6b4f1c" stroke-width="1.6" fill="none"/>' +
        '<path d="M-9,16 Q0,22 9,16" stroke="#6b4f1c" stroke-width="2" fill="none"/>' +
        '<circle cx="-14" cy="6" r="3.5" fill="#d79a52" opacity="0.6"/><circle cx="14" cy="6" r="3.5" fill="#d79a52" opacity="0.6"/></svg>';
    },
    moonFace: function (size) {
      return '<svg viewBox="-60 -60 120 120" width="' + size + '" height="' + size + '" aria-hidden="true">' +
        '<path d="M10,-48 C-22,-44 -42,-18 -40,8 C-38,34 -14,52 14,48 C-6,40 -18,22 -18,2 C-18,-20 -6,-38 10,-48Z" fill="#e3c06f" stroke="#a9843a" stroke-width="1.5"/>' +
        '<path d="M-30,-6 Q-25,-2 -21,-6" stroke="#6b4f1c" stroke-width="2" fill="none"/>' +
        '<path d="M-27,22 Q-23,25 -19,22" stroke="#6b4f1c" stroke-width="1.8" fill="none"/>' +
        '<path d="M26,-30 l2,6 6,2 -6,2 -2,6 -2,-6 -6,-2 6,-2z M36,10 l1.4,4 4,1.4 -4,1.4 -1.4,4 -1.4,-4 -4,-1.4 4,-1.4z M20,30 l1,3 3,1 -3,1 -1,3 -1,-3 -3,-1 3,-1z" fill="#d9b25e"/></svg>';
    },
    star: function (size, color) {
      return '<svg viewBox="-10 -10 20 20" width="' + size + '" height="' + size + '" aria-hidden="true"><path d="M0,-10 L2,-2 L10,0 L2,2 L0,10 L-2,2 L-10,0 L-2,-2Z" fill="' + (color || '#d9b25e') + '"/></svg>';
    },
    play: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M15 11 L30 20 L15 29 Z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="12" y="11" width="6" height="18" rx="1" fill="currentColor"/><rect x="22" y="11" width="6" height="18" rx="1" fill="currentColor"/></svg>',
    again: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M30 20 a10 10 0 1 1 -3 -7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M29 6 v9 h-9" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    mic: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="14" y="5" width="12" height="20" rx="6" fill="currentColor"/><path d="M9 19 a11 11 0 0 0 22 0 M20 30 v6 M14 36 h12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M30 20 H11 M18 12 L10 20 L18 28" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M12 12 L28 28 M28 12 L12 28" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>',
    bird: function (color) {
      return '<svg viewBox="-62 -104 160 136" aria-hidden="true"><g fill="' + (color || '#b81d25') + '">' +
        '<path d="M14,-22 C40,-14 70,4 94,20 L88,28 C64,18 36,6 8,-8 Z"/>' +
        '<path d="M-24,-44 C-30,-30 -24,-12 -8,-6 C8,0 26,-6 32,-18 C36,-28 30,-40 16,-46 C2,-52 -16,-52 -24,-44 Z"/>' +
        '<path d="M-38,-58 C-38,-70 -30,-80 -18,-82 C-24,-74 -22,-68 -14,-62 C-6,-56 -6,-46 -14,-40 C-24,-36 -36,-44 -38,-58Z"/>' +
        '<path d="M-30,-70 C-26,-84 -16,-94 -2,-98 C-8,-88 -8,-78 -2,-66 L-14,-62Z"/>' +
        '<path d="M-6,-40 C-4,-72 14,-96 40,-104 C34,-86 38,-70 30,-50 C24,-40 10,-36 -6,-40Z"/>' +
        '<path d="M-38,-62 L-55,-54 L-38,-46 Z"/></g></svg>';
    },
    // weather marks for the top-right line
    wx: function (kind, night) {
      var s = '<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true" fill="none" stroke="#f6eedb" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">';
      var sun = '<circle cx="24" cy="24" r="8"/><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11 11l3.5 3.5M33.5 33.5L37 37M37 11l-3.5 3.5M14.5 33.5L11 37"/>';
      var moon = '<path d="M28 8 a16 16 0 1 0 12 26 a13 13 0 0 1 -12 -26z"/>';
      var cloudP = '<path d="M14 32 h20 a7 7 0 0 0 0 -14 a10 10 0 0 0 -19 -2 a8 8 0 0 0 -1 16z"/>';
      if (kind === 'clear') s += night ? moon : sun;
      else if (kind === 'partly') s += (night ? '<path d="M16 6 a9 9 0 1 0 8 13 a7 7 0 0 1 -8 -13z"/>' : '<circle cx="17" cy="16" r="6"/><path d="M17 4v3M5 16h3M8.5 7.5l2 2M25.5 7.5l-2 2"/>') + '<path d="M18 38 h18 a6 6 0 0 0 0 -12 a9 9 0 0 0 -17 -1 a6.5 6.5 0 0 0 -1 13z"/>';
      else if (kind === 'overcast') s += cloudP;
      else if (kind === 'mist') s += '<path d="M8 14h32M12 22h28M8 30h30M14 38h20"/>';
      else if (kind === 'rain') s += cloudP + '<path d="M16 37l-2 5M24 37l-2 5M32 37l-2 5"/>';
      else if (kind === 'storm') s += cloudP + '<path d="M25 34l-4 6h6l-3 6" stroke="#f1cf6f"/>';
      else if (kind === 'snow') s += '<path d="M24 6v36M8.4 15l31.2 18M8.4 33l31.2-18M19 9l5 4 5-4M19 39l5-4 5 4"/>';
      return s + '</svg>';
    },
    // small engraved sunrise for the paper's ticket
    sunrise: '<svg viewBox="0 0 160 90" aria-hidden="true" fill="none" stroke="#5b4a2e" stroke-width="1.6" stroke-linecap="round">' +
      '<path d="M48 56 a32 32 0 0 1 64 0"/>' +
      '<path d="M80 14v10M56 22l6 8M104 22l-6 8M38 38l9 5M122 38l-9 5M30 56h10M120 56h10M66 18l3 9M94 18l-3 9"/>' +
      '<path d="M4 64 C30 52 52 58 80 56 C108 54 130 50 156 60"/>' +
      '<path d="M4 76 C40 66 80 72 116 66 C134 63 146 66 156 70"/>' +
      '<path d="M22 62v-10m-5 6l5-8 5 8M136 60v-12m-6 7l6-10 6 10"/>' +
      '<path d="M10 84h140" stroke-dasharray="3 5"/></svg>'
  };

  MP.art = { buildScene: buildScene, icons: icons, rng: rng };
})();
