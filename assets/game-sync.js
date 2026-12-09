// Saves a game's progress to Supabase so every device picks up where the
// last one left off. The games keep saving to localStorage exactly as before;
// this watches the keys a game names and mirrors them to the game_progress
// table (one row per game per household). Newest save wins.
//
//   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
//   <script src="../../assets/auth.js"></script>
//   <script src="../../assets/game-sync.js"></script>
//   <script>GameSync.start('spider', ['spider1.save', 'spider1.stats'], '../../games.html');</script>
//
// Must run before the game's own script. Works offline: changes wait on the
// device and go up the next time the game is opened with a connection.

(function (global) {
  var game, keys, metaKey, pushTimer = null, pulled = false, early = false;
  var rawSet = Storage.prototype.setItem;

  function meta() {
    try { return JSON.parse(localStorage.getItem(metaKey)) || {}; } catch (e) { return {}; }
  }
  function setMeta(m) { try { rawSet.call(localStorage, metaKey, JSON.stringify(m)); } catch (e) {} }

  function snapshot() {
    var d = {};
    keys.forEach(function (k) { var v = localStorage.getItem(k); if (v != null) d[k] = v; });
    return d;
  }

  function markChanged() {
    var m = meta(); m.m = Date.now(); setMeta(m);
    clearTimeout(pushTimer);
    pushTimer = setTimeout(push, 3000);
  }

  async function push() {
    clearTimeout(pushTimer); pushTimer = null;
    var m = meta();
    if (!m.m || m.m <= (m.s || 0)) return;
    var stamp = m.m;
    try {
      var r = await Auth.client.from('game_progress').upsert(
        { game: game, data: snapshot(), updated_at: new Date(stamp).toISOString() },
        { onConflict: 'household_id,game' });
      if (r.error) return;
      var now = meta(); now.s = stamp; setMeta(now);
    } catch (e) { /* offline: stays marked, goes up next time */ }
  }

  async function pull() {
    var remote = null;
    try {
      var r = await Auth.client.from('game_progress').select('data,updated_at').eq('game', game).maybeSingle();
      if (r.error) throw r.error;
      remote = r.data;
    } catch (e) {
      // offline or not signed in yet: keep what was played here for later
      if (!pulled && early) markChanged();
      pulled = true;
      return;
    }
    var m = meta();
    var rt = remote ? Date.parse(remote.updated_at) : 0;
    var firstTime = !m.s && !m.m;               // this device has never synced this game
    var dirty = (m.m || 0) > (m.s || 0);
    var takeRemote = remote && (firstTime || (rt > (m.s || 0) && (!dirty || rt > m.m)));
    if (takeRemote) {
      var same = true;
      keys.forEach(function (k) {
        var v = remote.data[k];
        if (v == null) return;
        if (localStorage.getItem(k) !== v) { same = false; rawSet.call(localStorage, k, v); }
      });
      setMeta({ m: rt, s: rt });
      pulled = true;
      if (!same) { clearTimeout(pushTimer); location.reload(); }
      return;
    }
    var wasEarly = !pulled && early;
    pulled = true;
    if (wasEarly || (!remote && Object.keys(snapshot()).length)) markChanged();
    else if (dirty) push();
  }

  function start(name, watchKeys, homeUrl) {
    game = name; keys = watchKeys; metaKey = 'gamesync.' + name;

    // Notice the game saving. Only a real change counts, so a game re-saving
    // the same thing on startup never overwrites a newer save from elsewhere.
    Storage.prototype.setItem = function (k, v) {
      var watched = this === localStorage && keys.indexOf(k) !== -1;
      var changed = watched && this.getItem(k) !== String(v);
      rawSet.call(this, k, v);
      if (!changed) return;
      if (pulled) markChanged(); else early = true;
    };

    Auth.requireAuth().then(function (session) { if (session) pull(); });

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') push();
      else if (pulled) pull();
    });
    global.addEventListener('pagehide', push);

    if (homeUrl) {
      document.addEventListener('DOMContentLoaded', function () {
        var a = document.createElement('a');
        a.href = homeUrl; a.textContent = '⌂'; a.setAttribute('aria-label', 'Back to hub');
        a.style.cssText = 'position:fixed;left:6px;bottom:calc(6px + env(safe-area-inset-bottom));z-index:9999;width:34px;height:34px;border-radius:50%;background:rgba(0,0,0,.28);color:#fff;font:20px/34px system-ui,sans-serif;text-align:center;text-decoration:none;opacity:.6';
        document.body.appendChild(a);
      });
    }
  }

  global.GameSync = { start: start };
})(window);
