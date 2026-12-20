/*
  sim.js — PROTOTYPE HOST, the simulator strip. Not part of the frame or the phone.
  Holds: the time-of-day slider and "run the day", quick times (dawn, noon, dusk...),
  season, weather, the temperature readout, computed sunrise and sunset for Millerton,
  "Use the real time and date", the sample sends (voice, postcard, note, two videos), Reset, the narrow-screen tabs,
  the Full screen button, and ?frame=1 (frame alone, filling the window).
  Talks to the frame only through window.Porch.setConditions / getConditions.
  Weather here is chosen by hand. In the real build, Open-Meteo goes here:
    fetch('https://api.open-meteo.com/v1/forecast?latitude=41.95&longitude=-73.51&current=temperature_2m,weather_code&temperature_unit=fahrenheit')
  then map weather_code to clear / partly / overcast / mist / rain / storm / snow and call
  Porch.setConditions({ weather, tempF }). No network calls are made in this prototype.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};
  var A = MP.astro, P = window.Porch;
  var el, sim = { real: true, y: 0, m: 0, d: 0, minutes: 0, season: 'winter', weather: 'snow', playing: false, speed: 6 };
  var SEASON_DATE = { winter: [12, 21], spring: [4, 20], summer: [6, 21], autumn: [10, 15] };
  var WEATHERS = [['clear', 'Clear'], ['partly', 'Partly cloudy'], ['overcast', 'Overcast'], ['mist', 'Mist'], ['rain', 'Rain'], ['storm', 'Thunderstorm'], ['snow', 'Snow']];
  var SPEEDS = [[2, '1 hour every 2 seconds'], [6, '1 hour every 6 seconds'], [20, '1 hour every 20 seconds']];

  function useReal() {
    var n = A.nowInMillerton();
    sim.real = true; sim.playing = false;
    sim.y = n.y; sim.m = n.m; sim.d = n.d; sim.minutes = n.minutes;
    sim.season = A.seasonOf(n.m);
    sim.weather = sim.season === 'winter' ? 'snow' : 'clear';
    P.resetSnow();
    P.setConditions({ date: null, season: sim.season, weather: sim.weather, tempF: null });
    render();
  }

  function push() {
    sim.real = false;
    P.setConditions({ date: { y: sim.y, m: sim.m, d: sim.d, minutes: sim.minutes }, season: sim.season, weather: sim.weather, tempF: null });
  }

  function setSeason(s) {
    sim.season = s;
    if (A.seasonOf(sim.m) !== s) { var sd = SEASON_DATE[s]; sim.m = sd[0]; sim.d = sd[1]; }
    if (s === 'winter' && sim.weather === 'clear') sim.weather = 'clear';
    P.resetSnow();
    push(); render();
  }

  function quickTimes() {
    var t = A.sunTimes(sim.y, sim.m, sim.d);
    return [
      ['Night', 90], ['Before dawn', t.sunrise - 45], ['Sunrise', t.sunrise + 4], ['Morning', t.sunrise + 150],
      ['Noon', t.noon], ['Golden hour', t.sunset - 45], ['Dusk', t.sunset + 14], ['Twilight', t.sunset + 40], ['Late evening', t.sunset + 150]
    ];
  }

  function render() {
    if (!el) return;
    var c = P.getConditions();
    if (sim.real) { sim.y = c.y; sim.m = c.m; sim.d = c.d; sim.minutes = c.minutes; }
    var t = A.sunTimes(sim.y, sim.m, sim.d);
    var seasons = ['winter', 'spring', 'summer', 'autumn'].map(function (s) {
      return '<button type="button" data-season="' + s + '" class="' + (s === sim.season ? 'on' : '') + '">' + s.charAt(0).toUpperCase() + s.slice(1) + '</button>';
    }).join('');
    var weathers = WEATHERS.map(function (w) {
      return '<button type="button" data-weather="' + w[0] + '" class="' + (w[0] === sim.weather ? 'on' : '') + '">' + w[1] + '</button>';
    }).join('');
    var speeds = SPEEDS.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === sim.speed ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('');
    var quick = quickTimes().map(function (q) { return '<button type="button" data-jump="' + Math.round(((q[1] % 1440) + 1440) % 1440) + '">' + q[0] + '</button>'; }).join('');
    el.innerHTML =
      '<div class="sim-head"><h2>Simulator</h2><p>Not part of the frame or the phone. Try any time, season and weather.</p>' +
      '<button type="button" class="sim-close" data-act="hideSim">Hide</button></div>' +
      '<div class="sim-grid">' +
      '<div class="sim-box wide"><div class="sim-label">Time of day <strong id="simTime">' + A.fmtTime(sim.minutes) + '</strong> ' +
      '<span class="sim-mode">' + (sim.real ? 'Real time in Millerton' : 'Simulated') + '</span></div>' +
      '<input type="range" id="simSlider" min="0" max="1439" step="1" value="' + Math.round(sim.minutes) % 1440 + '" aria-label="Time of day">' +
      '<div class="sim-row"><button type="button" class="sim-play" data-act="play">' + (sim.playing ? 'Pause' : 'Run the day') + '</button>' +
      '<label class="sim-speed">Speed <select id="simSpeed">' + speeds + '</select></label>' +
      '<button type="button" data-act="real" class="' + (sim.real ? 'on' : '') + '">Use the real time and date</button></div>' +
      '<div class="sim-row quick">' + quick + '</div></div>' +
      '<div class="sim-box"><div class="sim-label">Date <strong id="simDate">' + A.fmtDate(sim.y, sim.m, sim.d) + '</strong></div>' +
      '<div class="sim-facts"><span>Sunrise <strong>' + A.fmtTime(t.sunrise) + '</strong></span><span>Sunset <strong>' + A.fmtTime(t.sunset) + '</strong></span>' +
      '<span>Temperature <strong id="simTemp">' + c.tempF + '\u00b0F</strong></span></div>' +
      '<div class="sim-label">Season</div><div class="sim-row">' + seasons + '</div></div>' +
      '<div class="sim-box"><div class="sim-label">Weather</div><div class="sim-row wrap">' + weathers + '</div></div>' +
      '<div class="sim-box"><div class="sim-label">Send a sample from Ellie or Sam</div><div class="sim-row wrap">' +
      '<button type="button" data-sample="voice">Sample voice note</button><button type="button" data-sample="postcard">Sample postcard</button>' +
      '<button type="button" data-sample="note">Sample written note</button>' +
      '<button type="button" data-sample="video">Sample video</button><button type="button" data-sample="videoTall">Sample upright video</button></div>' +
      '<div class="sim-row"><button type="button" data-act="reset" class="quiet">Reset everything</button></div></div>' +
      '</div>';
    el.querySelector('#simSlider').addEventListener('input', function (e) {
      sim.playing = false; sim.minutes = +e.target.value; push(); live();
    });
    el.querySelector('#simSpeed').addEventListener('change', function (e) { sim.speed = +e.target.value; });
  }

  // cheap updates while the clock runs (no re-render)
  function live() {
    var c = P.getConditions();
    var tEl = el.querySelector('#simTime'); if (tEl) tEl.textContent = A.fmtTime(c.minutes);
    var dEl = el.querySelector('#simDate'); if (dEl) dEl.textContent = A.fmtDate(c.y, c.m, c.d);
    var tp = el.querySelector('#simTemp'); if (tp) tp.textContent = c.tempF + '\u00b0F';
    var sl = el.querySelector('#simSlider'); if (sl && document.activeElement !== sl) sl.value = Math.round(c.minutes) % 1440;
    var pl = el.querySelector('.sim-play'); if (pl) pl.textContent = sim.playing ? 'Pause' : 'Run the day';
  }

  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null;
    if (!t || !el.contains(t)) return;
    if (t.hasAttribute('data-season')) return setSeason(t.getAttribute('data-season'));
    if (t.hasAttribute('data-weather')) { sim.weather = t.getAttribute('data-weather'); if (sim.real) P.setConditions({ weather: sim.weather }); else push(); return render(); }
    if (t.hasAttribute('data-jump')) { sim.playing = false; sim.minutes = +t.getAttribute('data-jump'); push(); return render(); }
    if (t.hasAttribute('data-sample')) { MP.phone.sendSample(t.getAttribute('data-sample')); return; }
    var act = t.getAttribute('data-act');
    if (act === 'play') { sim.playing = !sim.playing; if (sim.playing && sim.real) push(); render(); }
    else if (act === 'real') useReal();
    else if (act === 'reset') { P.reset(); MP.phone.reset(); useReal(); }
    else if (act === 'hideSim') document.body.classList.remove('show-sim');
  }

  // run the day
  var lastTs = 0;
  function tick(ts) {
    var dt = lastTs ? Math.min(0.25, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    if (sim.playing && !document.hidden) {
      sim.minutes += dt * 60 / sim.speed;
      if (sim.minutes >= 1440) {
        sim.minutes -= 1440;
        var nd = A.addDays(sim.y, sim.m, sim.d, 1); sim.y = nd.y; sim.m = nd.m; sim.d = nd.d;
      }
      push();
      live();
    }
    MP.nextFrame(tick);
  }

  // narrow screens: Frame / Phone / Simulator tabs
  function tabs() {
    var nav = document.getElementById('narrowTabs');
    document.body.setAttribute('data-show', 'frame');
    nav.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      document.body.setAttribute('data-show', b.getAttribute('data-show'));
      var bs = nav.querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) bs[i].className = bs[i] === b ? 'on' : '';
      setTimeout(P.fit, 0);
    });
  }

  function fullscreen() {
    var btn = document.getElementById('fullscreenBtn'), bezel = document.getElementById('bezel');
    btn.addEventListener('click', function () {
      try {
        var req = bezel.requestFullscreen || bezel.webkitRequestFullscreen;
        if (!req) return;
        var r = req.call(bezel);
        if (r && r.catch) r.catch(function () { /* not allowed here */ });
      } catch (e) { /* not allowed here */ }
    });
    function onFs() {
      var on = !!(document.fullscreenElement || document.webkitFullscreenElement);
      document.body.classList.toggle('frame-only', on || frameParam);
      setTimeout(P.fit, 50);
    }
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
  }

  var frameParam = false;
  function mount() {
    try { frameParam = /[?&]frame=1\b/.test(window.location.search); } catch (e) { frameParam = false; }
    if (frameParam) {
      document.body.classList.add('frame-only');
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'sim-reveal'; b.textContent = 'Simulator';
      b.addEventListener('click', function () { document.body.classList.toggle('show-sim'); });
      document.body.appendChild(b);
    }
    el = document.getElementById('sim');
    el.addEventListener('click', onClick);
    tabs(); fullscreen();
    MP.phone.mount();
    useReal();
    P.fit();
    MP.nextFrame(tick);
    setInterval(function () { if (sim.real) live(); }, 1000);
  }

  mount();
})();
