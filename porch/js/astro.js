/*
  astro.js — the sun and the moon over Millerton, New York.
  Holds: NOAA solar formulas (sun altitude/azimuth, sunrise, sunset, solar noon),
  US Eastern daylight-saving rules, an approximate moon (phase, illumination, sky position),
  and small time-format helpers. No network, no dependencies.
  All "minutes" are local clock minutes after midnight in America/New_York.
*/
(function () {
  'use strict';
  var MP = window.MP = window.MP || {};
  var LAT = 41.95, LON = -73.51;
  var R = Math.PI / 180;

  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

  function dayOfYear(y, m, d) {
    var n = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][m - 1] + d;
    if (m > 2 && isLeap(y)) n++;
    return n;
  }

  // Day of month of the nth Sunday of a month (month 1-12)
  function nthSunday(y, month, n) {
    var first = new Date(Date.UTC(y, month - 1, 1)).getUTCDay();
    return 1 + ((7 - first) % 7) + (n - 1) * 7;
  }

  // Hours from UTC for New York on that date: -4 in daylight time, -5 otherwise
  function utcOffset(y, m, d) {
    var start = nthSunday(y, 3, 2), end = nthSunday(y, 11, 1);
    if (m > 3 && m < 11) return -4;
    if (m === 3) return d >= start ? -4 : -5;
    if (m === 11) return d < end ? -4 : -5;
    return -5;
  }

  // Equation of time (minutes) and solar declination (radians)
  function solarParams(y, m, d, minutes) {
    var days = isLeap(y) ? 366 : 365;
    var g = 2 * Math.PI / days * (dayOfYear(y, m, d) - 1 + (minutes / 60 - 12) / 24);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) -
      0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) -
      0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    return { eq: eq, decl: decl };
  }

  // Altitude and azimuth (degrees, azimuth from north, clockwise) for a declination and hour angle
  function altAz(declRad, haDeg) {
    var lat = LAT * R, ha = haDeg * R;
    var sinAlt = Math.sin(lat) * Math.sin(declRad) + Math.cos(lat) * Math.cos(declRad) * Math.cos(ha);
    var alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / R;
    var az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(declRad) * Math.cos(lat)) / R + 180;
    return { alt: alt, az: az };
  }

  function sunPosition(y, m, d, minutes) {
    var tz = utcOffset(y, m, d), p = solarParams(y, m, d, minutes);
    var tst = minutes + p.eq + 4 * LON - 60 * tz;
    var ha = tst / 4 - 180;
    var r = altAz(p.decl, ha);
    r.ha = ha; r.decl = p.decl;
    return r;
  }

  // Sunrise, sunset and solar noon in local minutes (standard 90.833 degree zenith)
  function sunTimes(y, m, d) {
    var tz = utcOffset(y, m, d), p = solarParams(y, m, d, 720);
    var lat = LAT * R;
    var c = Math.cos(90.833 * R) / (Math.cos(lat) * Math.cos(p.decl)) - Math.tan(lat) * Math.tan(p.decl);
    c = Math.max(-1, Math.min(1, c));
    var ha = Math.acos(c) / R;
    return {
      sunrise: 720 - 4 * (LON + ha) - p.eq + 60 * tz,
      sunset: 720 - 4 * (LON - ha) - p.eq + 60 * tz,
      noon: 720 - 4 * LON - p.eq + 60 * tz,
      tz: tz
    };
  }

  // Approximate moon: phase from a known new moon, position from its lag behind the sun.
  // Good to within a few degrees, which is plenty for a painting.
  function moonInfo(y, m, d, minutes) {
    var tz = utcOffset(y, m, d);
    var ms = Date.UTC(y, m - 1, d, 0, 0) + (minutes - 60 * tz) * 60000;
    var jd = ms / 86400000 + 2440587.5;
    var syn = 29.530588853;
    var age = ((jd - 2451550.1) % syn + syn) % syn;
    var p = age / syn;
    var s = sunPosition(y, m, d, minutes);
    var r = altAz(s.decl * Math.cos(2 * Math.PI * p), s.ha - 360 * p);
    r.phase = p;
    r.illum = (1 - Math.cos(2 * Math.PI * p)) / 2;
    return r;
  }

  function fmtTime(minutes) {
    var m = Math.round(minutes);
    m = ((m % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    var ap = h < 12 ? 'AM' : 'PM';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap;
  }

  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];

  function fmtDate(y, m, d) {
    var wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return DAYS[wd] + ', ' + MONTHS[m - 1] + ' ' + d;
  }
  function fmtShortDate(y, m, d) { return MONTHS[m - 1].slice(0, 3) + ' ' + d; }

  function addDays(y, m, d, n) {
    var t = new Date(Date.UTC(y, m - 1, d + n));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }

  // The real date and clock minutes in New York (falls back to this computer's clock)
  function nowInMillerton() {
    var now = new Date();
    try {
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'
      }).formatToParts(now);
      var o = {};
      for (var i = 0; i < parts.length; i++) o[parts[i].type] = parts[i].value;
      var hh = parseInt(o.hour, 10) % 24;
      return { y: +o.year, m: +o.month, d: +o.day, minutes: hh * 60 + (+o.minute) + (+o.second) / 60 };
    } catch (e) {
      return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate(),
        minutes: now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60 };
    }
  }

  function seasonOf(m) {
    if (m === 12 || m <= 2) return 'winter';
    if (m <= 5) return 'spring';
    if (m <= 8) return 'summer';
    return 'autumn';
  }

  // Next animation frame, with a timer as a fallback so motion still finishes when the
  // browser throttles animation frames (a background tab, a busy old WebView).
  MP.nextFrame = function (cb) {
    var done = false, t = null, r = null;
    function run() {
      if (done) return;
      done = true;
      if (r !== null) cancelAnimationFrame(r);
      if (t !== null) clearTimeout(t);
      cb(window.performance && performance.now ? performance.now() : Date.now());
    }
    r = requestAnimationFrame(run);
    t = setTimeout(run, 45);
  };

  MP.astro = {
    LAT: LAT, LON: LON,
    sunPosition: sunPosition, sunTimes: sunTimes, moonInfo: moonInfo, utcOffset: utcOffset,
    fmtTime: fmtTime, fmtDate: fmtDate, fmtShortDate: fmtShortDate, addDays: addDays,
    nowInMillerton: nowInMillerton, seasonOf: seasonOf, MONTHS: MONTHS
  };
})();
