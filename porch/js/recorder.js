/*
  recorder.js — shared by the frame and the phone. Records a voice note.
  Holds: MP.recorder.start(onTick) -> handle; handle.stop() -> Promise of
         { seconds, blob (whatever MediaRecorder produced, or null), url (object URL or null) }
         handle.cancel() throws the recording away.
  Only ever called from a tap. If the microphone works (getUserMedia + MediaRecorder) it
  records for real; every failure is caught quietly and the timer simply runs as a
  simulated recording. Stops by itself after 90 seconds.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};

  function start(onTick, maxSeconds) {
    var max = maxSeconds || 90, t0 = Date.now(), stream = null, rec = null, chunks = [], done = false, cancelled = false;
    var tick = setInterval(function () {
      var s = (Date.now() - t0) / 1000;
      if (onTick) onTick(s);
      if (s >= max && handle.onAutoStop) handle.onAutoStop();
    }, 250);

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) {
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
          if (done) { stopTracks(s); return; }
          stream = s;
          try {
            rec = new MediaRecorder(s);
            rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
            rec.start();
          } catch (e) { rec = null; }
        }).catch(function () { /* no microphone: simulated */ });
      }
    } catch (e) { /* simulated */ }

    function stopTracks(s) {
      try { var tr = s.getTracks(); for (var i = 0; i < tr.length; i++) tr[i].stop(); } catch (e) { /* ignore */ }
    }

    var handle = {
      stop: function () {
        done = true;
        clearInterval(tick);
        var seconds = Math.max(1, Math.round((Date.now() - t0) / 1000));
        return new Promise(function (resolve) {
          function finish() {
            if (stream) stopTracks(stream);
            var blob = null, url = null;
            try {
              if (chunks.length && !cancelled) {
                blob = new Blob(chunks, { type: (rec && rec.mimeType) || 'audio/webm' });
                url = URL.createObjectURL(blob);
              }
            } catch (e) { blob = null; url = null; }
            resolve({ seconds: seconds, blob: blob, url: url });
          }
          if (rec && rec.state !== 'inactive') {
            var timer = setTimeout(finish, 1500);
            rec.onstop = function () { clearTimeout(timer); finish(); };
            try { rec.stop(); } catch (e) { clearTimeout(timer); finish(); }
          } else finish();
        });
      },
      cancel: function () { cancelled = true; return handle.stop(); },
      onAutoStop: null
    };
    return handle;
  }

  function fmt(s) {
    s = Math.max(0, Math.round(s));
    return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  }

  MP.recorder = { start: start, fmt: fmt };
})();
