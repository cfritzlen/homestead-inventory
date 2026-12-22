/*
  frame-calm.js — FRAME ONLY. Keeps the picture frame cool.

  The frame's small processor has to redraw the whole 1920x1080 picture every time anything
  on it moves. The porch has about thirty gentle, never-ending motions (stars twinkling,
  clouds drifting, mist, the branch swaying, Yeti breathing, the lantern flickering). Left
  to run freely they make the frame redraw 30 times a second, all day: about 60% of the
  processor and 80 C. Measured on the FRAME156, 2026-12-21.

  So here those never-ending motions are held still and moved forward together a few times
  a second. They are all so slow that the eye cannot tell, and the frame redraws 4 times a
  second instead of 30 (about 15% of the processor, 64 C and falling).

  Left alone, at full smoothness: anything that happens once (the cardinal flying in, the
  bell ringing, a panel opening, fades) and the flip-book strips (walking, tail wags),
  which step at their own pace.
*/
(function () {
  'use strict';
  if (!document.getAnimations) return;                 // an older web engine: nothing to do
  var TICKS_A_SECOND = 4;
  var starts = new WeakMap();                          // each motion's own starting moment

  function ambient(a) {
    var e = a.effect;
    if (!e || !e.getTiming || e.getTiming().iterations !== Infinity) return false;   // happens once: leave it
    var el = e.target;
    if (!el) return false;
    try { if (/steps/.test(getComputedStyle(el).animationTimingFunction)) return false; } catch (err) { return false; }   // a flip-book strip
    return true;
  }

  function tick() {
    if (document.hidden) return;
    var now = performance.now(), list = document.getAnimations();
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (!ambient(a)) continue;
      if (a.playState !== 'paused' || !starts.has(a)) {
        starts.set(a, now - (a.currentTime || 0));
        a.pause();
      }
      a.currentTime = now - starts.get(a);
    }
  }

  setInterval(tick, 1000 / TICKS_A_SECOND);

  // Snow, rain, fireflies and leaves: drawn fewer times a second here than in a browser.
  var WEATHER_A_SECOND = 10;
  function weatherRate(n) { if (window.MP && MP.fx && MP.fx.rate) MP.fx.rate(n); }
  weatherRate(WEATHER_A_SECOND);

  window.FrameCalm = { ticksASecond: TICKS_A_SECOND, weatherRate: weatherRate };
})();
