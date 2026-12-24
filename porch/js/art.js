/*
  art.js — FRAME. The pictures.
  Holds: the code-drawn sky (gradient, stars, sun, moon, the overcast deck) inside
  <svg id="scene">, and the painted scene laid over it as HTML layers in <div id="art">
  (made here, right after the svg): painted clouds drifting in the sky, the view of the
  hillside and pond for each season, the season's branch, the timber porch (snowy or dry),
  the bell, the blanket, Yeti, the cardinal, Blue's treat dish, the coop and the chairs by
  the pond, the pond's animals (empty layers that scene.js fills: #pondLife on the water
  and the lawn, #leafFall for a falling leaf, #railLife on the porch rail), mist, the
  evening wash and the lantern glow; and Blue the cat's own layer
  (<div id="blue">, over the on-screen buttons, since she walks along the very front of
  the porch). Also the table of flip-book strips (STRIPS) and
  the strip box (stripEl) that scene.js plays. Every painting comes as a day and a night image
  (porch/art/<name>-day.webp and <name>-night.webp, made by porch/art/build-art.py);
  scene.js cross-fades them by the height of the sun.
  Also small icons used by the panels and the phone (sun and moon faces, weather marks,
  play, mic). Depends on nothing.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};

  // the paintings sit beside this script: .../porch/js/art.js -> .../porch/art/
  var ART = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/js\/art\.js(\?.*)?$/, 'art/') : 'porch/art/';
  })();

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

  // ---------- defs ----------
  function defs() {
    return '<defs>' +
      '<linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop id="sk0" offset="0" stop-color="#2f6fbf"/><stop id="sk1" offset="0.16" stop-color="#7fb0e0"/>' +
      '<stop id="sk2" offset="0.26" stop-color="#bcd8ec"/><stop id="sk3" offset="0.34" stop-color="#dfeaf0"/></linearGradient>' +
      '<radialGradient id="sunGlow"><stop offset="0" stop-color="#fff4d0" stop-opacity="0.85"/><stop offset="0.25" stop-color="#ffd890" stop-opacity="0.45"/><stop offset="1" stop-color="#ffd890" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="moonGlow"><stop offset="0" stop-color="#f3ecd2" stop-opacity="0.35"/><stop offset="1" stop-color="#f3ecd2" stop-opacity="0"/></radialGradient>' +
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

  // The overcast deck: a flat grey band low in the sky (colour and opacity set by
  // scene.js), under the painted clouds, so a cloudy sky reads as cloud cover.
  function deck() {
    var d = '', rnd = rng(77);
    for (var i = 0; i < 16; i++) d += '<circle cx="' + f(i * 130 + rnd() * 40) + '" cy="' + f(250 + rnd() * 60) + '" r="' + f(90 + rnd() * 50) + '"/>';
    return '<g id="overcast" opacity="0"><rect width="1920" height="260"/>' + d + '</g>';
  }

  // ---------- the paintings ----------
  // A painted piece: a day image and a night image stacked (classes pd / pn).
  // scene.js sets --night on #art; the night image's opacity follows it.
  function pair(name, extra) {
    return '<img class="pd" alt="" draggable="false" src="' + ART + name + '-day.webp"' + (extra || '') + '>' +
      '<img class="pn" alt="" draggable="false" src="' + ART + name + '-night.webp"' + (extra || '') + '>';
  }
  // A painting that already carries its own light (no day/night pair): shown as it is
  function solo(name, extra) {
    return '<img class="ps" alt="" draggable="false" src="' + ART + name + '.webp"' + (extra || '') + '>';
  }

  // ---------- flip-book strips ----------
  // Mirrors STRIPS in porch/art/build-art.py (the build checks it): frame count n and the
  // stored frame box fw x fh, frames side by side in one image (<name>-day/-night.webp).
  // s, x, y: how the box is shown in its group (scale, then the box's top-left in the
  // group's own pixels). Groups: 'lie' = the #yeti box (840x553), 'stand' = the #yeti box
  // too (standing Yeti is the lying dog at 1.55x, see build-art.py), 'far' = the far Yeti's
  // feet, 'bird' = the cardinal's feet (fly: the point under his breast), 'blue' = Blue's
  // box (see BLUE below).
  var STAND = { s: 1.55, x: -116, y: -193 };
  var STRIPS = {
    'yeti-ears':           { n: 3, fw: 840, fh: 553, g: 'lie' },
    'yeti-headturn':       { n: 4, fw: 840, fh: 553, g: 'lie' },
    'yeti-tail':           { n: 4, fw: 840, fh: 553, g: 'lie' },
    'yeti-getup':          { n: 6, fw: 680, fh: 500, g: 'stand' },  // lying -> standing
    'yeti-walk':           { n: 8, fw: 680, fh: 500, g: 'stand' },  // one stride a cycle
    'yeti-sit':            { n: 4, fw: 680, fh: 500, g: 'stand' },  // standing -> sitting
    'yeti-stretch':        { n: 4, fw: 800, fh: 500, g: 'stand' },  // stand, bow, yawn, stand
    'yeti-shake':          { n: 5, fw: 680, fh: 500, g: 'stand' },  // snowy -> shaken off
    'yeti-far-walk':       { n: 4, fw: 136, fh: 100, g: 'far' },
    'cardinal-fly':        { n: 6, fw: 291, fh: 212, g: 'bird', x: -132, y: -146 },
    'cardinal-fly-letter': { n: 6, fw: 291, fh: 212, g: 'bird', x: -132, y: -146 },
    'cardinal-land':       { n: 4, fw: 263, fh: 278, g: 'bird', x: -104, y: -203 },  // last frame = perched
    'cardinal-land-letter': { n: 4, fw: 263, fh: 278, g: 'bird', x: -104, y: -203 },
    'cardinal-hop':        { n: 3, fw: 218, fh: 224, g: 'bird', x: -95, y: -187 },
    'blue-walk':           { n: 6, fw: 317, fh: 213, g: 'blue' },  // one stride a cycle, facing right
    // sitting side-on, three-quarter, facing the viewer; head lowered, head down to eat
    'blue-sit':            { n: 5, fw: 317, fh: 213, g: 'blue' },
    'blue-eat':            { n: 2, fw: 340, fh: 213, g: 'blue' },  // crouched at her dish: head up, head down (from a clip)
    // The pond's animals, stored at the size they are shown at on the lawn (see POND).
    // On land: two walking poses, then head down to graze and lower still. Swimming:
    // afloat, head lowered, dabbling, head up.
    'ducks':               { n: 4, fw: 38, fh: 35, g: 'pond' },
    'ducks-swim':          { n: 4, fw: 38, fh: 35, g: 'pond' },
    'geese':               { n: 4, fw: 56, fh: 52, g: 'pond' },
    'geese-swim':          { n: 4, fw: 56, fh: 52, g: 'pond' },
    'hen':                 { n: 6, fw: 30, fh: 30, g: 'pond' },    // walk 0-2; head forward, down, pecking
    // the same hen four times the size, for the near lawn and the porch (porch/art/make-chickens.py)
    'henbig':              { n: 6, fw: 120, fh: 120, g: 'pond' },
    'juncos':              { n: 4, fw: 131, fh: 78, g: 'rail' },   // two birds: both up, left pecks, both, right
    'ripples':             { n: 4, fw: 80, fh: 40, g: 'pond' }     // a ring spreading on the water
  };

  // The bird feeder (made by porch/art/make-feeder.py, which holds the same sizes). It
  // hangs from the porch's top beam, its hook tucked up behind the beam. at: its top-left;
  // perch: where a bird's feet go on the left and the right perch, in the feeder's own
  // pixels. Every bird is a strip of four poses in one box (fw x fh), facing left, with
  // the point under its feet at foot: 0 alert, 1 head turned to us, 2 down for a seed,
  // 3 fluffed up. months: when it really comes to feeders around Millerton [first, last]
  // (null = all year; first > last runs over the new year).
  var FEEDER = {
    at: [1020, 20], w: 190, h: 228, perch: { left: [7, 207], right: [183, 207] },
    fw: 190, fh: 150, foot: [80, 136],
    birds: [
      ['chickadee', 'Black-capped chickadee', null], ['titmouse', 'Tufted titmouse', null],
      ['nuthatch', 'White-breasted nuthatch', null], ['downy', 'Downy woodpecker', null], ['bluejay', 'Blue jay', null],
      ['housefinch', 'House finch', null], ['redbellied', 'Red-bellied woodpecker', null],
      ['whitethroat', 'White-throated sparrow', [10, 4]], ['bluebird', 'Eastern bluebird', [3, 10]],
      ['goldfinch', 'American goldfinch', [4, 9]], ['grosbeak', 'Rose-breasted grosbeak', [5, 9]]
    ]
  };
  (function () {
    for (var i = 0; i < FEEDER.birds.length; i++) STRIPS['bird-' + FEEDER.birds[i][0]] = { n: 4, fw: FEEDER.fw, fh: FEEDER.fh, g: 'feeder' };
  })();
  // the far Yeti: shown at 0.42, his feet are at (66, 92) in the 136x100 frame
  var FAR = { s: 0.42, footX: 66, footY: 92 };

  // Blue the cat: every frame of both her strips is the same box, stored at the size she
  // is shown at. (footX, footY) is the point on the floor under the middle of her body;
  // floorY is where that point stands on the porch boards (stage pixels).
  var BLUE = { footX: 136, footY: 204, floorY: 1056, eatDx: -100 };   // eatDx: blue-eat's wider frame sits this far left of the others
  // Her treat dish, drawn by build-art.py (116x58; the middle of its rim is at 58,22),
  // on the boards at the foot of the letterbox post, between the blanket and the paper's
  // ticket, a little further back than the line Blue walks along, so she passes in front
  // of it. box: the tap target (stage pixels); at: the drawing's top-left inside the box.
  // TREATS: where each treat lies in the drawing [x, y, turn in degrees, scale], in the
  // order she eats them (she sits to the left of the dish).
  var DISH = { box: [1069, 972, 132, 100], at: [8, 9], w: 116, h: 58 };
  var TREATS = [[46, 23, -8, 1], [59, 18, 14, 0.92], [66, 28, 4, 1.04], [79, 21, -16, 0.96], [88, 27, 10, 0.9]];

  // A strip box: an overflow-hidden window with the reel (day and night images side by
  // side) inside, so both images always show the same frame. scene.js moves the reel.
  function stripEl(name) {
    var S = STRIPS[name], d = document.createElement('div');
    d.className = 'strip';
    d.style.width = S.fw + 'px'; d.style.height = S.fh + 'px';
    d.innerHTML = '<div class="reel" style="width:' + (S.n * S.fw) + 'px;height:' + S.fh + 'px">' +
      pair(name, ' width="' + (S.n * S.fw) + '" height="' + S.fh + '"') + '</div>';
    return d;
  }

  // Which hillside-and-pond painting each season shows. The views are not aligned with
  // each other, so the coop and the chairs by the water have their own place in each:
  // [left, bottom, scale] in stage pixels, always on grass or snow, never on the water.
  // far: where Yeti is seen on his patrol: [x where he comes into sight, x where he sits,
  // y of his feet], on the lawn between the letterbox post and the coop, in front of the
  // pond's edge and above the porch rail.
  // For the pond's animals: swim = open water right of the dock (Yeti's head hides the
  // water to the left), clear of the shore, the ice and the lily pads [x0, x1, y0, y1 of
  // the waterline], or null when the pond is iced over; bank = where ducks and geese
  // come up onto the lawn [x, y]; heron = where the heron stands at the water's edge
  // [x, y] in the views it comes in; hen = y of the hen's feet on the grass in front of
  // the coop.
  var VIEWS = {
    'winter':    { coop: [1546, 706, 1], shore: [836, 714, 1], far: [1515, 1330, 722],
      swim: null, bank: [1240, 690], heron: null, hen: 716 },
    'thaw':      { coop: [1556, 728, 1], shore: [836, 734, 1], far: [1525, 1330, 727],
      swim: [1020, 1370, 602, 640], bank: [1240, 700], heron: null, hen: 736 },
    'spring':    { coop: [1550, 716, 1], shore: [836, 728, 1], far: [1520, 1330, 724],
      swim: [1020, 1470, 600, 638], bank: [1240, 682], heron: [1425, 679], hen: 726 },
    'summer':    { coop: [1556, 722, 1], shore: [836, 732, 1], far: [1525, 1330, 725],
      swim: [1020, 1520, 612, 652], bank: [1240, 700], heron: [1425, 689], hen: 732 },
    'autumn':    { coop: [1548, 712, 1], shore: [836, 720, 1], far: [1515, 1330, 723],
      swim: [1020, 1490, 602, 634], bank: [1240, 681], heron: [1425, 673], hen: 722 },
    'late-fall': { coop: [1552, 724, 1], shore: [836, 732, 1], far: [1520, 1330, 726],
      swim: [1020, 1500, 602, 646], bank: [1240, 690], heron: null, hen: 734 },
    // a winter with no snow on the ground: the late-fall painting with the pond iced over
    // (made by porch/art/make-frozen.py), so everything stands where it does in late fall
    'frozen':    { coop: [1552, 724, 1], shore: [836, 732, 1], far: [1520, 1330, 726],
      swim: null, bank: [1240, 690], heron: null, hen: 734 }
  };

  // The pond's animals (scene.js moves them). foot: the point under each animal in its
  // stored frame (swimmers: on the waterline; ripples: the middle of the ring). still:
  // the single paintings, [width, height]. Places that are the same in every view:
  // graze = the stretch of lawn where ducks and geese walk [x0, x1, y of their feet];
  // deer = where the deer stand; henX = how far from the coop the hen wanders; juncos =
  // where they sit on the rail, at its right end past the coop [x, y on the snowy rail]
  // (the dry rail is lower by GEO.bird.dryDY). Everything on land is on the lawn between
  // the letterbox post and the coop: Yeti on his blanket hides the lawn to the left.
  // Places that differ are in VIEWS below (swim, bank, heron, hen).
  var POND = {
    foot: { 'ducks': [19, 33], 'ducks-swim': [19, 30], 'geese': [28, 49], 'geese-swim': [28, 44], 'hen': [15, 28], 'henbig': [60, 112],
      'juncos': [65, 73], 'ripples': [40, 20], 'deer': [50, 79], 'heron': [11, 48], 'leaf': [20, 22], 'woodsman': [11, 46] },
    still: { 'deer': [100, 82], 'heron': [29, 50], 'leaf': [40, 44], 'woodsman': [22, 46] },
    // the family's chickens: [strip, how many]. A colour with no painting yet (no STRIPS
    // line 'hen-<colour>' and 'henbig-<colour>') is shown as the black hen until it has one.
    chickens: [['hen', 5], ['hen-bw', 2], ['hen-grey', 5], ['hen-red', 5], ['hen-white', 8]],
    // where hens roost at night, in the trees behind the coop: [right of the coop's left edge, above its foot]
    roost: [[150, -118], [186, -150], [214, -104], [238, -168], [262, -128], [176, -196], [286, -96]],
    graze: [1250, 1400, 722], deer: [1310, 724], henX: [1468, 1540], juncos: [1752, 744],
    // the wild yeti (not the dog): gaps in the trees on the far shore where he may stand
    woods: [[1395, 492], [1548, 490], [1668, 496]]
  };
  // The wild yeti of the far woods: no painting, only a small dark shape among the trees
  // (drawn here), with two pale eyes that show at night. A thing to be spotted, rarely.
  var WOODSMAN = '<svg width="22" height="46" viewBox="0 0 22 46" aria-hidden="true"><g fill="#15141a">' +
    '<ellipse cx="11" cy="6" rx="4.2" ry="5.2"/>' +
    '<path d="M4 12 Q11 8 18 12 L19 28 Q18 31 16 30 L16 45 L12.6 45 L12 31 L10 31 L9.4 45 L6 45 L6 30 Q4 31 3 28 Z"/>' +
    '<path d="M4.5 12 Q0.8 19 1.6 31 L4.6 31 Q5 21 6.4 15 Z"/><path d="M17.5 12 Q21.2 19 20.4 31 L17.4 31 Q17 21 15.6 15 Z"/></g>' +
    '<g fill="#efe7bd" style="opacity:calc(var(--night, 0) * 0.85)"><circle cx="9.6" cy="5.8" r="0.65"/><circle cx="12.4" cy="5.8" r="0.65"/></g></svg>';

  function placed(cls, name, p) {
    return '<div class="piece ' + cls + '" style="left:' + p[0] + 'px;bottom:' + (1080 - p[1]) + 'px;transform:scale(' + p[2] + ')">' + pair(name) + '</div>';
  }

  // A view group (built when first needed so other seasons load lazily)
  function viewEl(key) {
    var v = VIEWS[key], d = document.createElement('div');
    d.className = 'view';
    d.setAttribute('data-view', key);
    d.innerHTML = '<div class="full">' + pair('view-' + key) + '</div>' + placed('coop', 'coop', v.coop) + placed('shore', 'shore', v.shore);
    return d;
  }

  // A branch reaching in from the top right, between the view and the porch, one for
  // each season's view. The paintings are cut to BOX by build-art.py (BRANCH_BOX there);
  // the branch sways very slowly about the point where it leaves the frame (origin).
  var BRANCH = { box: [1250, 0, 670, 330], origin: [670, 66] };
  var BRANCH_FOR = { winter: 'winter', thaw: 'bare', spring: 'spring', summer: 'summer', autumn: 'autumn', 'late-fall': 'bare', frozen: 'bare' };
  function branchEl(name) {
    var b = BRANCH.box, d = document.createElement('div');
    d.className = 'branch';
    d.style.cssText = 'left:' + b[0] + 'px;top:' + b[1] + 'px;width:' + b[2] + 'px;height:' + b[3] + 'px';
    d.innerHTML = '<div class="sway" style="transform-origin:' + BRANCH.origin[0] + 'px ' + BRANCH.origin[1] + 'px">' +
      pair('branch-' + name, ' width="' + b[2] + '" height="' + b[3] + '"') + '</div>';
    return d;
  }

  // Painted clouds (clouds-1..3, stored 720 wide; heights below), drifting slowly left
  // to right behind the view, so the hills hide whatever reaches below the sky. Fair
  // clouds are white (a few for clear and partly cloudy), cover clouds are the grey look
  // (many, for overcast, mist, rain, storm and snow); each has a night look made by
  // build-art.py. frame.css shows each set by the weather class on the stage.
  // [painting, set, top, scale, drift seconds, delay]
  var CLOUD_H = [274, 249, 237];
  var CLOUDS = [
    [1, 'cf cf1', 40, 0.62, 900, -150], [2, 'cf cf2', 110, 0.5, 1100, -700], [3, 'cf', 20, 0.7, 1000, -480],
    [1, 'cg', -40, 1.05, 760, -60], [2, 'cg', 50, 0.9, 820, -300], [3, 'cg', -10, 1.1, 700, -420],
    [2, 'cg', 90, 0.85, 880, -590], [1, 'cg', 20, 0.95, 780, -700], [3, 'cg', 120, 0.8, 940, -180],
    [2, 'cg', -50, 1.15, 720, -520]
  ];
  function clouds() {
    var out = '';
    for (var i = 0; i < CLOUDS.length; i++) {
      var c = CLOUDS[i], name = 'clouds-' + c[0] + (c[1] === 'cg' ? '-grey' : '');
      out += '<div class="cl ' + c[1] + '" style="top:' + c[2] + 'px">' +
        '<div class="drift" style="animation-duration:' + c[4] + 's;animation-delay:' + c[5] + 's">' +
        '<div class="csc" style="transform:scale(' + c[3] + ')">' + pair(name, ' width="720" height="' + CLOUD_H[c[0] - 1] + '"') + '</div></div></div>';
    }
    return '<div id="cloudsArt">' + out + '</div>';
  }

  // The painted envelope (envelope.png, 54x24 at 1x), for the rail and the letterbox
  function envelopeImg(w) {
    var h = Math.round(w * 24 / 54);
    return '<span class="env" style="width:' + w + 'px;height:' + h + 'px">' + pair('envelope', ' width="' + w + '" height="' + h + '"') + '</span>';
  }

  // Positions shared with scene.js (stage pixels)
  var GEO = {
    yeti: { left: 90, top: 487, w: 840, h: 553 },          // lies on the blanket, faces right
    blanket: { left: 45, top: 878 },
    bell: { left: 1680, top: 45, w: 132, h: 300, pivotX: 61 }, // same box as BELL_BOX in build-art.py
    lantern: { x: 196, y: 296 },                            // centre of the lantern's glass
    // the cardinal paintings are 194x194 (whole canvas); his feet are at (64.6,150.9) in them
    // perchY is on the snowy rail; the dry rail's top is lower by dryDY
    bird: { w: 194, h: 194, footX: 64.6, footY: 150.9, perchX: 1332, perchY: 744, dryDY: 10 },
    railEnvelope: { x: 1250, y: 741 }
  };

  function paintings() {
    return '' +
      clouds() +
      '<div id="views"></div>' +
      // the pond's animals, on the water and the lawn (scene.js fills this)
      '<div id="pondLife"></div>' +
      // Yeti far off on the lawn during his patrol (scene.js places and moves him)
      '<div id="farYeti"><div id="fWalk"><div id="fFlip"><div id="fScale" style="left:' + (-FAR.footX * FAR.s) + 'px;top:' + (-FAR.footY * FAR.s) + 'px;transform:scale(' + FAR.s + ')"></div></div></div></div>' +
      '<div id="mist">' +
      '<div class="mistband m1" style="top:380px;height:110px"></div>' +
      '<div class="mistband m2" style="top:450px;height:150px"></div>' +
      '<div class="mistband m3" style="top:560px;height:150px;opacity:0.8"></div></div>' +
      // the season's branch (scene.js adds it, see branchEl)
      '<div id="branches"></div>' +
      // a leaf falling from the autumn branch, behind the porch
      '<div id="leafFall"></div>' +
      // the bird feeder, under the porch so the beam hides the top of its hook; the day's
      // bird comes to #feederLife (scene.js), and its name shows below while it is there
      '<div id="feeder" style="left:' + FEEDER.at[0] + 'px;top:' + FEEDER.at[1] + 'px;width:' + FEEDER.w + 'px;height:' + FEEDER.h + 'px">' +
      '<div class="fdL fdDry">' + pair('feeder', ' width="' + FEEDER.w + '" height="' + FEEDER.h + '"') + '</div>' +
      '<div class="fdL fdSnow">' + pair('feeder-snow', ' width="' + FEEDER.w + '" height="' + FEEDER.h + '"') + '</div>' +
      '<div id="feederLife"></div><div id="feederName"></div></div>' +
      // the snowy porch and the dry one, painted to the same outline; scene.js shows one
      // (fading the new one in over the old). Their night paintings have the lantern lit.
      '<div id="porchArt" class="full">' +
      '<div class="porchL full on" data-porch="snow">' + pair('porch-snow') + '</div>' +
      '<div class="porchL full" data-porch="dry">' + pair('porch') + '</div></div>' +
      '<div id="lanternLit"></div>' +
      // the juncos on the rail
      '<div id="railLife"></div>' +
      '<div id="bell" class="hot" role="button" aria-label="Send a cardinal" style="left:' + GEO.bell.left + 'px;top:' + GEO.bell.top + 'px;width:' + GEO.bell.w + 'px;height:' + GEO.bell.h + 'px">' +
      '<div class="bellSwing" style="transform-origin:' + GEO.bell.pivotX + 'px 0">' +
      '<div class="bellL bSnow">' + pair('bell-snow') + '</div><div class="bellL bDry">' + pair('bell') + '</div>' +
      '<div class="bellTag"><span>Send a cardinal</span><i></i></div></div></div>' +
      '<div id="letterbox" class="hot" role="button" aria-label="Earlier letters">' +
      '<div id="mailLetters">' + envelopeImg(46) + envelopeImg(46) + '</div></div>' +
      '<div id="blanket" class="piece" style="left:' + GEO.blanket.left + 'px;top:' + GEO.blanket.top + 'px">' + pair('blanket') + '</div>' +
      // Yeti: lying paintings and lying strips breathe in #yBreath; standing ones live in
      // #yScale (the same dog at 1.55x), which #yWalk carries along the porch and #yFlip
      // turns round (about the middle of his body). scene.js fills both.
      '<div id="yeti" style="left:' + GEO.yeti.left + 'px;top:' + GEO.yeti.top + 'px;width:' + GEO.yeti.w + 'px;height:' + GEO.yeti.h + 'px">' +
      '<div id="yPose"><div id="yBreath"></div></div>' +
      '<div id="yWalk"><div id="yFlip" style="transform-origin:' + (STAND.x + 317 * STAND.s) + 'px 0">' +
      '<div id="yScale" style="left:' + STAND.x + 'px;top:' + STAND.y + 'px;transform:scale(' + STAND.s + ')"></div></div></div></div>' +
      '<div id="railEnvelope" style="left:' + (GEO.railEnvelope.x - 27) + 'px;top:' + (GEO.railEnvelope.y - 21) + 'px">' + envelopeImg(54) + '</div>' +
      '<div id="cardinal" class="hot" role="button" aria-label="Open the letter">' +
      '<div id="cBird" class="perched" style="transform-origin:0 0"></div>' +
      '<div class="cHit"></div></div>' +
      // Blue's dish: the saucer, the treats (scene.js drops them and takes them away), and
      // the near side of the saucer again on top, so the treats lie inside it
      '<div id="dish" class="hot" role="button" aria-label="Put out treats for Blue" style="left:' + DISH.box[0] + 'px;top:' + DISH.box[1] + 'px;width:' + DISH.box[2] + 'px;height:' + DISH.box[3] + 'px">' +
      '<div class="dishArt" style="left:' + DISH.at[0] + 'px;top:' + DISH.at[1] + 'px">' + pair('dish', ' width="' + DISH.w + '" height="' + DISH.h + '"') +
      '<div id="treats">' + treats() + '</div>' +
      '<div class="dishFront">' + pair('dish-front', ' width="' + DISH.w + '" height="' + DISH.h + '"') + '</div></div></div>' +
      '<div id="wash"></div>' +
      '<div id="lampGlowG"><div class="lampFlicker"></div><div class="lampSpill"></div></div>';
  }

  function treats() {
    var out = '';
    for (var i = 0; i < TREATS.length; i++) {
      var t = TREATS[i];
      out += '<span class="treat" style="left:' + (t[0] - 9) + 'px;top:' + (t[1] - 7) + 'px;animation-delay:' + (i * 0.11).toFixed(2) + 's">' +
        '<span class="tTurn" style="transform:rotate(' + t[2] + 'deg) scale(' + t[3] + ')">' + pair('treat', ' width="18" height="14"') + '</span></span>';
    }
    return out;
  }

  // Blue's layer: #bWalk is the point under her on the floor (scene.js slides it along
  // the porch); her soft shadow and #bPose, the frame box that scene.js fills with her
  // strips, hang from it.
  function blueLayer(stageEl) {
    var d = document.getElementById('blue');
    if (!d) {
      d = document.createElement('div');
      d.id = 'blue';
      // over the note bar and the ticket, under the panels
      var panels = document.getElementById('panels');
      if (panels && panels.parentNode === stageEl) stageEl.insertBefore(d, panels); else stageEl.appendChild(d);
    }
    d.innerHTML = '<div id="bWalk" style="top:' + BLUE.floorY + 'px"><div class="bShadow"></div>' +
      '<div id="bPose" style="left:' + (-BLUE.footX) + 'px;top:' + (-BLUE.footY) + 'px;width:' + STRIPS['blue-walk'].fw + 'px;height:' + STRIPS['blue-walk'].fh + 'px;transform-origin:' + BLUE.footX + 'px ' + BLUE.footY + 'px"></div></div>';
    return d;
  }

  // ---------- full scene ----------
  function buildScene(svg) {
    svg.innerHTML = defs() + '<g id="skyLayer">' + sky() + deck() + '</g>';
    var art = document.getElementById('art');
    if (!art) {
      art = document.createElement('div');
      art.id = 'art';
      art.setAttribute('aria-hidden', 'false');
      svg.parentNode.insertBefore(art, svg.nextSibling);
    }
    art.innerHTML = paintings();
    blueLayer(svg.parentNode);
    return art;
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

  MP.art = { buildScene: buildScene, icons: icons, rng: rng, viewEl: viewEl, VIEWS: VIEWS, GEO: GEO, pair: pair, solo: solo, WOODSMAN: WOODSMAN,
    branchEl: branchEl, BRANCH_FOR: BRANCH_FOR,
    STRIPS: STRIPS, STAND: STAND, FAR: FAR, BLUE: BLUE, DISH: DISH, POND: POND, FEEDER: FEEDER, stripEl: stripEl, base: ART };
})();
