package com.porchlight.shell;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * The porch, full screen. The page and its paintings are stored inside the app
 * (assets/www) and served to the web view as https://porch.local/..., so the porch
 * opens with no internet and the page still counts as a secure page (needed for
 * the microphone).
 */
public class MainActivity extends Activity {
    static final String TAG = "PorchShell";
    static final String HOST = "porch.local";
    static final String START = "https://" + HOST + "/index.html";

    static final String APP_VERSION = "test-0.3";
    static final long CHECKIN_EVERY = 10 * 60 * 1000;     // how often the frame says how it is
    static final long TRIAL_MS = 90 * 1000;               // how long a new page has to say it is up

    private WebView web;
    private NativeMic mic;
    private Pages pages;
    private final long upSince = android.os.SystemClock.elapsedRealtime();   // not the wall clock: that is wrong until the network sets it
    private final android.os.Handler care = new android.os.Handler(android.os.Looper.getMainLooper());

    // ---- showing a page, and giving a new one its trial ----

    /** Shows the porch. A new page on trial must say it is up in time, or the old one returns. */
    private void loadPage() {
        care.removeCallbacks(trialOver);
        while (pages.aboutToLoad()) { /* a trial that has failed: fall back and count again */ }
        if (pages.trial() != null) care.postDelayed(trialOver, TRIAL_MS);
        Log.i(TAG, "showing page " + pages.showing() + (pages.trial() != null ? " (on trial)" : ""));
        web.loadUrl(START);
    }

    private final Runnable trialOver = new Runnable() { public void run() {
        if (pages.trial() == null) return;
        pages.trialFailed("it did not come up within " + (TRIAL_MS / 1000) + " seconds");
        loadPage();
    } };

    // ---- looking after the frame from afar ----

    /**
     * Every ten minutes the frame tells the family's server how it is, and is told back
     * which porch page it should be showing and at most one errand from a short fixed
     * list (reload, restart, back). It only ever asks; nothing can call in.
     */
    private final Runnable checkin = new Runnable() { public void run() {
        care.removeCallbacks(checkin);
        care.postDelayed(checkin, CHECKIN_EVERY);
        new Thread(new Runnable() { public void run() { checkInNow(); } }).start();
    } };

    private void checkInNow() {
        try {
            org.json.JSONObject report = new org.json.JSONObject();
            report.put("app", APP_VERSION);
            report.put("page", pages.current());
            if (pages.trial() != null) report.put("trial", pages.trial());
            report.put("lastError", pages.lastError());
            report.put("upMinutes", (android.os.SystemClock.elapsedRealtime() - upSince) / 60000);
            report.put("tempC", tempC());
            report.put("mic", mic.usbMic() != null);
            report.put("freeMB", getFilesDir().getUsableSpace() / (1024 * 1024));
            org.json.JSONObject ask = new org.json.JSONObject();
            ask.put("action", "checkin");
            ask.put("report", report);
            String[] r = post(ask.toString());
            if (!"200".equals(r[0])) { Log.i(TAG, "check-in: the server answered " + r[0]); return; }
            org.json.JSONObject a = new org.json.JSONObject(r[1]);

            final org.json.JSONObject cmd = a.optJSONObject("command");
            org.json.JSONObject pg = a.optJSONObject("page");
            boolean newPage = pg != null && pages.install(pg.optString("version"), pg.optString("url"), pg.optString("sha256"));
            if (newPage) runOnUiThread(new Runnable() { public void run() { loadPage(); } });

            if (cmd != null) {
                android.content.SharedPreferences sp = getSharedPreferences("frame", MODE_PRIVATE);
                final String id = cmd.optString("id"), what = cmd.optString("do");
                if (id.length() > 0 && !id.equals(sp.getString("lastErrand", ""))) {
                    sp.edit().putString("lastErrand", id).commit();          // each errand is run once
                    Log.i(TAG, "errand from afar: " + what);
                    runOnUiThread(new Runnable() { public void run() {
                        if ("reload".equals(what)) loadPage();
                        else if ("back".equals(what)) { if (pages.stepBack()) loadPage(); }
                        else if ("restart".equals(what)) restartApp();
                    } });
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "check-in failed: " + e);
        }
    }

    private static int tempC() {
        try {
            java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader("/sys/class/thermal/thermal_zone0/temp"));
            try { return Integer.parseInt(r.readLine().trim()) / 1000; } finally { r.close(); }
        } catch (Exception e) { return -1; }
    }

    /** Closes the app and starts it again a second later. */
    private void restartApp() {
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        android.app.PendingIntent pi = android.app.PendingIntent.getActivity(this, 7, i, android.app.PendingIntent.FLAG_CANCEL_CURRENT);
        ((android.app.AlarmManager) getSystemService(ALARM_SERVICE)).set(android.app.AlarmManager.RTC, System.currentTimeMillis() + 1500, pi);
        finishAffinity();
        System.exit(0);
    }

    /** One question to the porch-frame server function, with this frame's key. Returns {status, text}; status "0" = unreachable. */
    private String[] post(String body) {
        int status = 0;
        String text = "";
        java.net.HttpURLConnection c = null;
        try {
            c = (java.net.HttpURLConnection) new java.net.URL(FRAME_URL).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("x-frame-key", frameKey());
            byte[] out = body.getBytes("UTF-8");
            c.setFixedLengthStreamingMode(out.length);
            c.getOutputStream().write(out);
            c.getOutputStream().close();
            status = c.getResponseCode();
            InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
            java.io.ByteArrayOutputStream buf = new java.io.ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int n;
            while (in != null && (n = in.read(chunk)) > 0 && buf.size() < 4000000) buf.write(chunk, 0, n);
            text = buf.toString("UTF-8");
        } catch (Exception e) {
            Log.w(TAG, "frame call failed: " + e);
            status = 0;
        } finally {
            if (c != null) c.disconnect();
        }
        return new String[] { String.valueOf(status), text };
    }

    /**
     * The frame's volume buttons. Left to Android they do nothing while the porch is
     * showing (measured on the FRAME156), so the porch turns the sound up and down itself
     * and shows Android's volume bar.
     */
    @Override
    public boolean onKeyDown(int key, android.view.KeyEvent e) {
        if (key == android.view.KeyEvent.KEYCODE_VOLUME_UP || key == android.view.KeyEvent.KEYCODE_VOLUME_DOWN) {
            android.media.AudioManager am = (android.media.AudioManager) getSystemService(Context.AUDIO_SERVICE);
            am.adjustStreamVolume(android.media.AudioManager.STREAM_MUSIC,
                    key == android.view.KeyEvent.KEYCODE_VOLUME_UP ? android.media.AudioManager.ADJUST_RAISE : android.media.AudioManager.ADJUST_LOWER,
                    android.media.AudioManager.FLAG_SHOW_UI);
            Log.i(TAG, "volume button: now " + am.getStreamVolume(android.media.AudioManager.STREAM_MUSIC)
                    + " of " + am.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC));
            return true;
        }
        return super.onKeyDown(key, e);
    }

    @Override
    public boolean onKeyUp(int key, android.view.KeyEvent e) {
        if (key == android.view.KeyEvent.KEYCODE_VOLUME_UP || key == android.view.KeyEvent.KEYCODE_VOLUME_DOWN) return true;
        return super.onKeyUp(key, e);
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        mic = new NativeMic(getApplicationContext());
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);        // the porch wakes the screen when it starts
        // Not FLAG_SHOW_WHEN_LOCKED or FLAG_DISMISS_KEYGUARD: on the FRAME156 they crash
        // Android's own system screen (it has no status bar to hide). The frame has no lock.

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        setContentView(web);
        hideBars();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        WebView.setWebContentsDebuggingEnabled(true);   // test build only

        web.addJavascriptInterface(new Bridge(), "PorchShell");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        askForPermissions();
        pages = new Pages(getApplicationContext());
        loadPage();
        care.postDelayed(checkin, 30000);

        // No network at start. A frame that has never been given a Wi-Fi network (her first
        // evening) shows the Wi-Fi screen at once. One that knows a network is probably just
        // ahead of the router after a power cut: it waits four minutes, looking every
        // fifteen seconds, and shows the Wi-Fi screen only if the network never comes back.
        if (getIntent().getBooleanExtra("wifi", false)) openWifi();
        else if (!online()) {
            if (!knowsANetwork()) openWifi();
            else care.postDelayed(new Runnable() {
                int looks = 0;
                public void run() {
                    if (online()) { Log.i(TAG, "the network came back after " + (looks * 15) + " seconds"); return; }
                    if (++looks >= 16) { Log.i(TAG, "still no network after four minutes: showing the Wi-Fi screen"); openWifi(); }
                    else care.postDelayed(this, 15000);
                }
            }, 15000);
        }
    }

    /** True when the frame has been given at least one Wi-Fi network before. */
    private boolean knowsANetwork() {
        try {
            android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            List<android.net.wifi.WifiConfiguration> known = wm == null ? null : wm.getConfiguredNetworks();
            return known != null && !known.isEmpty();
        } catch (Exception e) { return false; }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra("wifi", false)) openWifi();
        if (intent.getBooleanExtra("reload", false)) loadPage();
        if (intent.getBooleanExtra("checkin", false)) care.post(checkin);   // test: check in now, not in ten minutes
        // Test build only: lets a computer on the debugging link run a line of script in the page.
        String js = intent.getStringExtra("js");
        String js64 = intent.getStringExtra("js64");       // the same, base64, to survive the command line
        if (js64 != null) js = new String(android.util.Base64.decode(js64, android.util.Base64.DEFAULT));
        if (js != null) web.evaluateJavascript(js, null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideBars();
        web.onResume();
    }

    @Override
    protected void onPause() {
        mic.stop();          // never keep listening when the porch is not on screen
        web.onPause();
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    @Override
    public void onBackPressed() { /* nowhere to go back to: the porch is the whole frame */ }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private boolean online() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        NetworkInfo n = cm == null ? null : cm.getActiveNetworkInfo();
        return n != null && n.isConnected();
    }

    private void openWifi() {
        startActivity(new Intent(this, WifiActivity.class));
    }

    private void askForPermissions() {
        List<String> need = new ArrayList<String>();
        String[] all = { Manifest.permission.RECORD_AUDIO, Manifest.permission.ACCESS_COARSE_LOCATION };
        for (String p : all) {
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) need.add(p);
        }
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), 1);
    }

    /** What the page can ask of the shell. Kept deliberately tiny. */
    class Bridge {
        @JavascriptInterface
        public void openWifi() {
            runOnUiThread(new Runnable() { public void run() { MainActivity.this.openWifi(); } });
        }
        @JavascriptInterface
        public boolean online() { return MainActivity.this.online(); }
        @JavascriptInterface
        public String version() { return APP_VERSION; }
        /** Which porch page is showing ("built-in" or a version name). */
        @JavascriptInterface
        public String page() { return pages.showing(); }
        /** The page says it is up and working. A new page on trial becomes the page. */
        @JavascriptInterface
        public void pageOk() {
            runOnUiThread(new Runnable() { public void run() { care.removeCallbacks(trialOver); pages.trialPassed(); } });
        }
        /** True when a USB microphone is plugged into the frame. */
        @JavascriptInterface
        public boolean hasMic() { return mic.usbMic() != null; }
        /** Starts recording: "usb", "builtin" or "error: ...". Only ever called from a tap. */
        @JavascriptInterface
        public String micStart() { return mic.start(); }
        /** Stops recording and returns a WAV file in base64 ("" if nothing was recorded). */
        @JavascriptInterface
        public String micStop() { return mic.stop(); }
        /** The loudest moment so far, 0 to 32767. */
        @JavascriptInterface
        public int micPeak() { return mic.peak(); }

        /**
         * The scrambled copy (sha-256) of this frame's key: what the family puts in the
         * database to let this frame in. Safe to show; the key cannot be worked out from it.
         */
        @JavascriptInterface
        public String frameId() { return sha256Hex(frameKey()); }

        /**
         * Sends one question to the porch-frame server function with this frame's key, and
         * hands the answer to the page as FrameData._done(id, status, text). The page never
         * sees the key. Status 0 means the server could not be reached.
         */
        @JavascriptInterface
        public void frameCall(final int id, final String body) {
            if (body.contains("\"checkin\"")) return;      // only the app itself checks in, never the page
            new Thread(new Runnable() { public void run() {
                String[] r = post(body);
                final String js = "window.FrameData&&FrameData._done(" + id + "," + r[0] + "," + org.json.JSONObject.quote(r[1]) + ")";
                runOnUiThread(new Runnable() { public void run() { web.evaluateJavascript(js, null); } });
            } }).start();
        }
    }

    /** The one address the frame talks to for the family's messages. */
    static final String FRAME_URL = "https://jzpipxvxrtdhmsdkveog.supabase.co/functions/v1/porch-frame";

    /**
     * This frame's key: 32 random bytes, made here the first time it is needed and kept
     * in the app's private storage. It is only ever sent to FRAME_URL.
     */
    private synchronized String frameKey() {
        android.content.SharedPreferences p = getSharedPreferences("frame", MODE_PRIVATE);
        String k = p.getString("key", null);
        if (k == null) {
            byte[] b = new byte[32];
            new java.security.SecureRandom().nextBytes(b);
            k = hex(b);
            p.edit().putString("key", k).commit();
        }
        return k;
    }

    static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x & 0xff));
        return s.toString();
    }

    static String sha256Hex(String text) {
        try {
            return hex(java.security.MessageDigest.getInstance("SHA-256").digest(text.getBytes("UTF-8")));
        } catch (Exception e) {
            return "";
        }
    }

    class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            if (!HOST.equals(u.getHost())) return null;          // weather, fonts: the real network
            String path = u.getPath();
            if (path == null || path.equals("/")) path = "/index.html";
            if (path.contains("..")) return notFound();
            try {
                InputStream in = pages.open(path);
                return new WebResourceResponse(mime(path), textual(path) ? "utf-8" : null, in);
            } catch (IOException e) {
                Log.w(TAG, "missing " + path);
                return notFound();
            }
        }

        /** The web engine stopped (crashed or was closed to free memory): start the porch again. */
        @Override
        public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
            Log.w(TAG, "the web engine stopped (crashed=" + detail.didCrash() + "): starting again");
            care.post(new Runnable() { public void run() { restartApp(); } });
            return true;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            // The frame never opens a website: only its own stored page.
            return !HOST.equals(request.getUrl().getHost());
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            // Test build: window.__fpsStart() makes the page report how smoothly it is drawing,
            // every five seconds, until window.__fpsStop is set. Off unless asked for: the
            // counter itself keeps the frame busy.
            view.evaluateJavascript(
                    "window.__fpsStart=function(){window.__fpsStop=0;var n=0,t=performance.now(),worst=0,last=t;"
                    + "function f(){var now=performance.now();n++;if(now-last>worst)worst=now-last;last=now;"
                    + "if(now-t>=5000){console.log('PORCHFPS '+(n*1000/(now-t)).toFixed(1)+' worst-gap-ms '+worst.toFixed(0));n=0;t=now;worst=0;}"
                    + "if(!window.__fpsStop)requestAnimationFrame(f);}requestAnimationFrame(f);};", null);
        }

        private WebResourceResponse notFound() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    new java.util.HashMap<String, String>(), new java.io.ByteArrayInputStream(new byte[0]));
        }
    }

    class Chrome extends WebChromeClient {
        @Override
        public void onPermissionRequest(final PermissionRequest request) {
            runOnUiThread(new Runnable() {
                public void run() {
                    boolean ours = HOST.equals(request.getOrigin().getHost());
                    boolean mic = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
                    List<String> ok = new ArrayList<String>();
                    for (String r : request.getResources()) {
                        if (ours && mic && PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) ok.add(r);
                    }
                    Log.i(TAG, "page asked for " + java.util.Arrays.toString(request.getResources()) + " granted " + ok);
                    if (ok.isEmpty()) request.deny(); else request.grant(ok.toArray(new String[0]));
                }
            });
        }

        @Override
        public boolean onConsoleMessage(ConsoleMessage m) {
            Log.i("PorchConsole", m.messageLevel() + " " + m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
            return true;
        }
    }

    static boolean textual(String p) {
        return p.endsWith(".html") || p.endsWith(".js") || p.endsWith(".css") || p.endsWith(".json") || p.endsWith(".svg");
    }

    static String mime(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1).toLowerCase();
        if (e.equals("html")) return "text/html";
        if (e.equals("js")) return "application/javascript";
        if (e.equals("css")) return "text/css";
        if (e.equals("json")) return "application/json";
        if (e.equals("svg")) return "image/svg+xml";
        if (e.equals("webp")) return "image/webp";
        if (e.equals("png")) return "image/png";
        if (e.equals("jpg") || e.equals("jpeg")) return "image/jpeg";
        if (e.equals("gif")) return "image/gif";
        if (e.equals("webm")) return "video/webm";
        if (e.equals("mp4")) return "video/mp4";
        if (e.equals("mp3")) return "audio/mpeg";
        if (e.equals("wav")) return "audio/wav";
        if (e.equals("ogg")) return "audio/ogg";
        if (e.equals("woff2")) return "font/woff2";
        return "application/octet-stream";
    }
}
