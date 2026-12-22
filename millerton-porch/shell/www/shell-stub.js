/*
  shell-stub.js — TEST BUILD ONLY. Stands in for assets/voice.js and assets/porch-data.js
  so the real porch page (porch.html) runs on the frame with no sign-in and no database.
  Nothing is sent anywhere. Use the Simulator button for pretend notes.
  It also reports to the shell's log:
    PORCHMIC ...  what happened when the page asked for the microphone and recorded
    PORCHERR ...  any script error
*/
(function () {
  'use strict';
  function log(s) { try { console.log(s); } catch (e) {} }
  window.addEventListener('error', function (e) { log('PORCHERR ' + (e.message || '') + ' @ ' + (e.filename || '') + ':' + (e.lineno || '')); });
  window.addEventListener('unhandledrejection', function (e) { log('PORCHERR promise ' + (e.reason && (e.reason.message || e.reason))); });

  function ok(v) { return Promise.resolve(v); }
  // Only when the frame's own data layer (frame-data.js) is not there, e.g. in a browser.
  if (!window.PorchData) window.PorchData = {
    init: function () { return ok(); },
    letters: function () { return ok([]); },
    open: function (row) { return ok(row); },
    press: function () { return ok([]); },
    landed: function () { return ok(); },
    opened: function () { return ok(); },
    hello: function () { return ok(); },
    voiceReply: function () { return ok(); },
    pressNow: function () { return ok({ error: 'test build' }); },
    pressVoice: function () { return ok({ error: 'test build' }); },
    watch: function () {}
  };
  window.Voice = { toWav: function (blob) { return ok(blob); } };

  // ---- microphone: say what the page was given ----
  var md = navigator.mediaDevices;
  log('PORCHMIC support mediaDevices=' + !!md + ' getUserMedia=' + !!(md && md.getUserMedia) + ' MediaRecorder=' + !!window.MediaRecorder + ' secure=' + window.isSecureContext);
  if (md && md.getUserMedia) {
    var real = md.getUserMedia.bind(md);
    md.getUserMedia = function (c) {
      return real(c).then(function (s) {
        var t = s.getAudioTracks()[0];
        log('PORCHMIC granted track="' + (t && t.label) + '" state=' + (t && t.readyState));
        // how loud is what arrives? 0 = digital silence (nothing wired to that input)
        try {
          var AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), an = ac.createAnalyser(), buf = new Uint8Array(1024), peak = 0;
          ac.createMediaStreamSource(s).connect(an);
          var iv = setInterval(function () {
            an.getByteTimeDomainData(buf);
            for (var i = 0; i < buf.length; i++) { var d = Math.abs(buf[i] - 128); if (d > peak) peak = d; }
          }, 100);
          setTimeout(function () { clearInterval(iv); log('PORCHMIC level peak=' + peak + ' of 127 rate=' + ac.sampleRate); try { ac.close(); } catch (e) {} }, 4000);
        } catch (e) { log('PORCHMIC level check failed ' + e.message); }
        return s;
      }, function (e) { log('PORCHMIC refused ' + e.name + ': ' + e.message); throw e; });
    };
    if (md.enumerateDevices) md.enumerateDevices().then(function (list) {
      log('PORCHMIC devices ' + list.map(function (d) { return d.kind + (d.label ? '(' + d.label + ')' : ''); }).join(', '));
    }, function () {});
  }
  // On the frame the shell records (it can choose the USB microphone; a web page cannot).
  // Same shape as MP.recorder.start: a handle whose stop() gives { seconds, blob, url }.
  if (window.MP && MP.recorder && window.PorchShell && PorchShell.micStart) {
    MP.recorder.start = function (onTick, maxSeconds) {
      var max = maxSeconds || 90, t0 = Date.now(), cancelled = false, stopped = false;
      var kind = PorchShell.micStart();
      log('PORCHMIC shell recording started using=' + kind);
      var tick = setInterval(function () {
        var s = (Date.now() - t0) / 1000;
        if (onTick) onTick(s);
        if (s >= max && handle.onAutoStop) handle.onAutoStop();
      }, 250);
      var handle = {
        stop: function () {
          if (stopped) return Promise.resolve({ seconds: 1, blob: null, url: null });
          stopped = true;
          clearInterval(tick);
          var seconds = Math.max(1, Math.round((Date.now() - t0) / 1000)), peak = PorchShell.micPeak(), b64 = PorchShell.micStop();
          var blob = null, url = null;
          if (b64 && !cancelled && kind.indexOf('error') !== 0) {
            var bin = atob(b64), bytes = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            blob = new Blob([bytes], { type: 'audio/wav' });
            url = URL.createObjectURL(blob);
          }
          log('PORCHMIC shell recording stopped seconds=' + seconds + ' bytes=' + (blob ? blob.size : 0) + ' peak=' + peak + ' of 32767');
          return Promise.resolve({ seconds: seconds, blob: blob, url: url });
        },
        cancel: function () { cancelled = true; return handle.stop(); },
        onAutoStop: null
      };
      return handle;
    };
  } else if (window.MP && MP.recorder) {
    var start = MP.recorder.start;
    MP.recorder.start = function (onTick, max) {
      log('PORCHMIC recording started');
      var h = start(onTick, max), stop = h.stop;
      h.stop = function () {
        return stop.call(h).then(function (r) {
          log('PORCHMIC recording stopped seconds=' + r.seconds + ' bytes=' + (r.blob ? r.blob.size : 0) + ' type=' + (r.blob ? r.blob.type : 'none'));
          return r;
        });
      };
      return h;
    };
  }

  // ---- test controls: the Wi-Fi screen, and a plain microphone check with playback ----
  document.addEventListener('DOMContentLoaded', function () {
    var full = document.getElementById('full');
    if (full) full.style.display = 'none';            // the shell is already full screen

    function btn(label, left) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = label;
      b.style.cssText = 'position:fixed;z-index:60;bottom:10px;left:' + left + 'px;min-height:44px;padding:0 14px;font:600 15px system-ui,sans-serif;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.45);color:#fff';
      document.body.appendChild(b);
      tools.push(b);
      return b;
    }
    // The porch shows no buttons. The test buttons (and the page's Simulator button) appear
    // only after pressing and holding the top-left corner for three seconds, and hide the same way.
    var tools = [], shown = false, sim = document.getElementById('simBtn'), simBox = document.getElementById('simBox');
    function show(on) {
      shown = on;
      for (var i = 0; i < tools.length; i++) tools[i].style.display = on ? '' : 'none';
      if (sim) sim.style.display = on ? '' : 'none';
      if (!on && simBox) simBox.classList.remove('open');
    }
    // Nothing is laid over the page for this (an invisible patch there once covered the
    // panels' back button): the page just watches where a finger goes down.
    var hold = null;
    function down(e) {
      var p = e.touches ? e.touches[0] : e;
      clearTimeout(hold);
      if (p && p.clientX < window.innerWidth * 0.08 && p.clientY < window.innerHeight * 0.14)
        hold = setTimeout(function () { show(!shown); }, 3000);
    }
    function up() { clearTimeout(hold); }
    ['touchstart', 'mousedown'].forEach(function (n) { document.addEventListener(n, down, { capture: true, passive: true }); });
    ['touchend', 'touchcancel', 'touchmove', 'mouseup'].forEach(function (n) { document.addEventListener(n, up, { capture: true, passive: true }); });
    window.PorchTest = { show: show };
    setTimeout(function () { show(false); }, 0);

    var w = btn('Wi-Fi', 10);
    w.onclick = function () { if (window.PorchShell) PorchShell.openWifi(); };

    var m = btn('Mic test', 84), rec = null;
    m.onclick = function () {
      if (rec) return;
      if (!(window.MP && MP.recorder)) { log('PORCHMIC no recorder'); return; }
      m.textContent = 'Recording 5s\u2026';
      rec = MP.recorder.start(null, 30);
      setTimeout(function () {
        rec.stop().then(function (r) {
          rec = null;
          if (!r.url) { m.textContent = 'Mic test: no sound recorded'; return; }
          m.textContent = 'Playing it back\u2026';
          var a = new Audio(r.url);
          a.volume = 1;
          a.onloadedmetadata = function () { log('PORCHMIC playback loaded duration=' + a.duration); };
          a.onplaying = function () { log('PORCHMIC playback playing muted=' + a.muted + ' volume=' + a.volume); };
          a.onstalled = function () { log('PORCHMIC playback stalled'); };
          a.onended = function () { log('PORCHMIC playback ended at=' + a.currentTime); m.textContent = 'Mic test'; };
          a.onerror = function () { log('PORCHMIC playback error'); m.textContent = 'Mic test: could not play'; };
          a.play().catch(function (e) { log('PORCHMIC play refused ' + e.name); m.textContent = 'Mic test'; });
        });
      }, 5000);
    };
  });
})();
