package com.porchlight.shell;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * The porch pages kept on the frame, and which one is showing.
 *
 * One page is built into the app and can never be lost ("built-in"). Newer ones arrive
 * from the family's server as a zip, are checked against the fingerprint (sha-256) the
 * server gave, and are unpacked into the app's private folder.
 *
 * A new page is always on trial first. It has to say "I am up" (pageOk) within a minute
 * and a half of being shown. If it does, it becomes the page. If it does not, or the app
 * has had to start it three times, it is marked bad, never tried again, and the frame
 * goes back to the page it had. So a broken update cannot leave her with a blank frame.
 */
class Pages {
    static final String TAG = "PorchPages";
    static final String BUILT_IN = "built-in";
    static final long MAX_ZIP = 60L * 1024 * 1024;
    static final long MAX_UNPACKED = 200L * 1024 * 1024;

    private final Context ctx;
    private final SharedPreferences p;
    private final File root;

    Pages(Context c) {
        ctx = c;
        p = c.getSharedPreferences("pages", Context.MODE_PRIVATE);
        root = new File(c.getFilesDir(), "pages");
        root.mkdirs();
    }

    static boolean validName(String v) { return v != null && v.matches("[A-Za-z0-9._-]{1,40}") && !v.equals(BUILT_IN) && !v.startsWith("."); }

    private File dir(String v) { return new File(root, v); }
    private boolean have(String v) { return BUILT_IN.equals(v) || (validName(v) && new File(dir(v), "index.html").isFile()); }

    /** The page that has proved itself. */
    synchronized String current() {
        String v = p.getString("current", BUILT_IN);
        return have(v) ? v : BUILT_IN;
    }
    /** A new page being tried, or null. */
    synchronized String trial() {
        String v = p.getString("trial", null);
        return v != null && have(v) ? v : null;
    }
    /** What the web view is given right now. */
    synchronized String showing() { String t = trial(); return t != null ? t : current(); }
    synchronized String lastError() { return p.getString("lastError", ""); }
    synchronized boolean isBad(String v) { return p.getStringSet("bad", new HashSet<String>()).contains(v); }

    /** One file of the page that is showing. path starts with "/". */
    synchronized InputStream open(String path) throws IOException {
        String v = showing();
        if (BUILT_IN.equals(v)) return ctx.getAssets().open("www" + path);
        File base = dir(v), f = new File(base, path.substring(1));
        if (!f.getCanonicalPath().startsWith(base.getCanonicalPath() + File.separator)) throw new IOException("outside the page");
        return new FileInputStream(f);
    }

    /**
     * Called each time a page starts to load. If a trial page has now been started three
     * times without saying it is up, it has failed. Returns true if the page changed as a
     * result (the caller then loads again).
     */
    synchronized boolean aboutToLoad() {
        String t = trial();
        if (t == null) return false;
        int tries = p.getInt("trialTries", 0) + 1;
        if (tries > 3) { trialFailed("it was started three times and never came up"); return true; }
        p.edit().putInt("trialTries", tries).commit();
        return false;
    }

    /** The trial page says it is up: it is now the page. */
    synchronized void trialPassed() {
        String t = trial();
        if (t == null) return;
        String old = current();
        p.edit().putString("current", t).putString("previous", old).remove("trial").remove("trialTries").putString("lastError", "").commit();
        Log.i(TAG, "page " + t + " is up and is now the page (before: " + old + ")");
        tidy();
    }

    /** The trial page did not come up: never try it again, stay with the page we had. */
    synchronized void trialFailed(String why) {
        String t = p.getString("trial", null);
        if (t == null) return;
        markBad(t, why);
        p.edit().remove("trial").remove("trialTries").commit();
        tidy();
    }

    /** Told from afar to go back: the current page is marked bad and the one before it returns. */
    synchronized boolean stepBack() {
        String cur = current();
        if (BUILT_IN.equals(cur)) return false;
        String prev = p.getString("previous", BUILT_IN);
        if (!have(prev) || prev.equals(cur)) prev = BUILT_IN;
        markBad(cur, "sent back from afar");
        p.edit().putString("current", prev).putString("previous", BUILT_IN).remove("trial").remove("trialTries").commit();
        tidy();
        return true;
    }

    private void markBad(String v, String why) {
        Set<String> bad = new HashSet<String>(p.getStringSet("bad", new HashSet<String>()));
        bad.add(v);
        p.edit().putStringSet("bad", bad).putString("lastError", "page " + v + ": " + why).commit();
        Log.w(TAG, "page " + v + " is marked bad: " + why);
    }

    /** Keeps the current page, the one before it and any trial; removes the rest. */
    private void tidy() {
        String cur = current(), prev = p.getString("previous", BUILT_IN), t = p.getString("trial", null);
        File[] all = root.listFiles();
        if (all == null) return;
        for (File f : all) {
            String n = f.getName();
            if (n.equals(cur) || n.equals(prev) || n.equals(t)) continue;
            delete(f);
        }
    }

    private static void delete(File f) {
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) delete(k);
        f.delete();
    }

    /**
     * Fetches a page, checks its fingerprint and unpacks it, then puts it on trial.
     * Slow: call from a background thread. Returns true if the page is ready to be shown.
     */
    boolean install(String version, String url, String sha256) {
        if (!validName(version) || isBad(version) || version.equals(current()) || version.equals(trial())) return false;
        File zip = new File(ctx.getCacheDir(), "page.zip"), part = new File(root, ".part");
        try {
            delete(part);
            // 1. download
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
            c.setConnectTimeout(20000);
            c.setReadTimeout(60000);
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            long got = 0;
            try {
                if (c.getResponseCode() != 200) throw new IOException("the server answered " + c.getResponseCode());
                InputStream in = c.getInputStream();
                FileOutputStream out = new FileOutputStream(zip);
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) {
                    got += n;
                    if (got > MAX_ZIP) throw new IOException("too large");
                    md.update(buf, 0, n);
                    out.write(buf, 0, n);
                }
                out.close();
            } finally {
                c.disconnect();
            }
            // 2. is it the file the server meant?
            String sum = MainActivity.hex(md.digest());
            if (!sum.equalsIgnoreCase(sha256)) throw new IOException("the fingerprint does not match");
            // 3. unpack beside the others, then move into place in one step
            part.mkdirs();
            String base = part.getCanonicalPath() + File.separator;
            long total = 0;
            ZipInputStream z = new ZipInputStream(new FileInputStream(zip));
            try {
                ZipEntry e;
                byte[] buf = new byte[65536];
                while ((e = z.getNextEntry()) != null) {
                    File f = new File(part, e.getName().replace('\\', '/'));
                    if (!f.getCanonicalPath().startsWith(base)) throw new IOException("a file points outside the page");
                    if (e.isDirectory()) { f.mkdirs(); continue; }
                    f.getParentFile().mkdirs();
                    FileOutputStream out = new FileOutputStream(f);
                    int n;
                    while ((n = z.read(buf)) > 0) {
                        total += n;
                        if (total > MAX_UNPACKED) { out.close(); throw new IOException("too large unpacked"); }
                        out.write(buf, 0, n);
                    }
                    out.close();
                }
            } finally {
                z.close();
            }
            if (!new File(part, "index.html").isFile()) throw new IOException("there is no index.html in it");
            synchronized (this) {
                delete(dir(version));
                if (!part.renameTo(dir(version))) throw new IOException("could not move it into place");
                p.edit().putString("trial", version).putInt("trialTries", 0).commit();
            }
            Log.i(TAG, "page " + version + " fetched (" + got + " bytes) and put on trial");
            return true;
        } catch (Exception e) {
            Log.w(TAG, "page " + version + " was not installed: " + e);
            // a download that failed is tried again later; a file that is wrong is not
            String m = String.valueOf(e.getMessage());
            if (m.contains("fingerprint") || m.contains("outside") || m.contains("index.html") || m.contains("too large")) {
                synchronized (this) { markBad(version, m); }
            } else {
                synchronized (this) { p.edit().putString("lastError", "page " + version + ": " + m).commit(); }
            }
            delete(part);
            return false;
        } finally {
            zip.delete();
        }
    }
}
