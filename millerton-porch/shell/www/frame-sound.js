/*
  frame-sound.js — FRAME ONLY. Makes spoken recordings loud enough on the frame's speaker.

  The frame's small speaker plays a normal recording far too quietly, even with the volume
  at its top step, and its sound chip has no further level control (measured on the
  FRAME156, 2026-12-21). So every spoken recording the porch plays (a voice message, the
  Pollyanna Press being read) goes through a boost first:

    1. the deep bass the speaker cannot play is cut (it only makes it buzz),
    2. the range where speech is clearest is lifted a little,
    3. loud and quiet parts are evened out, and the whole is raised about seven times,
    4. a limiter stops the result from crackling.

  With this at the top volume step the paper was judged "very loud ... great". The frame's
  volume buttons then set how loud she wants it.

  The porch plays every spoken recording with `new Audio(url)`, so that is what is caught
  here. Left alone: the animal sounds and the bell (made by porch/js/sound.js) and videos.
  A recording is only boosted when it is one the page already holds (blob:, data: or the
  page's own address); anything else plays as it always did. If the boost cannot be set
  up, the recording still plays, just unboosted.
*/
(function () {
  'use strict';
  var Native = window.Audio, Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Native || !Ctx) return;

  var ctx = null, input = null, tapIn = null, tapOut = null;

  function build() {
    if (ctx) return;
    ctx = new Ctx();
    var high = ctx.createBiquadFilter(), speech = ctx.createBiquadFilter(), even = ctx.createDynamicsCompressor(),
        raise = ctx.createGain(), limit = ctx.createDynamicsCompressor();
    high.type = 'highpass'; high.frequency.value = 220;
    speech.type = 'peaking'; speech.frequency.value = 2800; speech.Q.value = 0.8; speech.gain.value = 5;
    even.threshold.value = -30; even.knee.value = 10; even.ratio.value = 8; even.attack.value = 0.003; even.release.value = 0.2;
    raise.gain.value = 7;
    limit.threshold.value = -3; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.08;
    tapIn = ctx.createAnalyser(); tapOut = ctx.createAnalyser();
    high.connect(speech); speech.connect(even); even.connect(raise); raise.connect(limit); limit.connect(ctx.destination);
    high.connect(tapIn); limit.connect(tapOut);          // for FrameSound.levels(), nothing is heard through these
    input = high;
  }

  function ours(src) {
    return /^(blob:|data:)/.test(src) || src.indexOf(location.origin + '/') === 0;
  }

  // Sends one recording through the boost. Only once the boost is certainly running:
  // a recording joined to a stalled boost would play silent.
  function join(a) {
    if (a.__boosted || !a.src || !ours(a.src)) return;
    try {
      build();
      var go = function () {
        if (a.__boosted || ctx.state !== 'running') return;
        a.__boosted = true;
        ctx.createMediaElementSource(a).connect(input);
      };
      if (ctx.state === 'running') go();
      else ctx.resume().then(go, function () {});
    } catch (e) { console.log('PORCHSOUND boost not set up: ' + e.message); }
  }

  function Boosted(src) {
    var a = new Native();
    a.addEventListener('play', function () { join(a); });
    // a line in the frame's log for each recording played, so a silent one can be traced
    a.addEventListener('playing', function () { console.log('PORCHSOUND playing, boosted=' + !!a.__boosted + ', boost ' + (ctx ? ctx.state : 'not built')); });
    a.addEventListener('error', function () { console.log('PORCHSOUND could not play: error ' + (a.error ? a.error.code : '?')); });
    if (src !== undefined) { a.src = src; join(a); }
    return a;
  }
  Boosted.prototype = Native.prototype;
  window.Audio = Boosted;

  function peak(node) {
    var d = new Float32Array(node.fftSize), m = 0;
    node.getFloatTimeDomainData(d);
    for (var i = 0; i < d.length; i++) { var v = Math.abs(d[i]); if (v > m) m = v; }
    return Math.round(m * 1000) / 1000;
  }

  window.FrameSound = {
    // how strong the sound is going into the boost and coming out (0 to 1), for testing
    levels: function () { return ctx ? { state: ctx.state, into: peak(tapIn), out: peak(tapOut) } : null; }
  };
})();
