package com.porchlight.shell;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.wifi.ScanResult;
import android.net.wifi.WifiConfiguration;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Bundle;
import android.os.Handler;
import android.text.InputType;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The one screen she may ever need besides the porch: pick your Wi-Fi from a list,
 * type its password, done. Large type, plain words, one button to leave.
 * A wrong password never leaves the frame stranded: the network that was working
 * before is put back.
 */
public class WifiActivity extends Activity {
    static final String TAG = "PorchWifi";
    static final int INK = Color.rgb(0x1F, 0x2A, 0x22), PAPER = Color.rgb(0xF6, 0xEE, 0xDC),
            GREEN = Color.rgb(0x2F, 0x4A, 0x3A), BRASS = Color.rgb(0xC9, 0xA2, 0x4D);

    private WifiManager wifi;
    private LinearLayout list;
    private TextView status;
    private final Handler handler = new Handler();
    private boolean listening = false;

    private final BroadcastReceiver scanDone = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { showNetworks(); }
    };

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        wifi = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(PAPER);
        root.setPadding(dp(48), dp(28), dp(48), dp(24));

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = text("Connect the porch to your Wi-Fi", 34, INK, true);
        top.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        Button again = button("Look again", false);
        again.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { scan(); } });
        top.addView(again);
        Button close = button("Back to the porch", true);
        close.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { finish(); } });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = dp(16);
        top.addView(close, lp);
        root.addView(top);

        status = text("", 22, GREEN, false);
        status.setPadding(0, dp(10), 0, dp(14));
        root.addView(status);

        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(list);
        root.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        setContentView(root);
    }

    @Override
    protected void onResume() {
        super.onResume();
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        registerReceiver(scanDone, new IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION));
        listening = true;
        if (!wifi.isWifiEnabled()) wifi.setWifiEnabled(true);
        showNetworks();
        scan();
    }

    @Override
    protected void onPause() {
        if (listening) { unregisterReceiver(scanDone); listening = false; }
        handler.removeCallbacksAndMessages(null);
        super.onPause();
    }

    private void scan() {
        say(connectedLine() + "Looking for networks nearby\u2026");
        boolean started = wifi.startScan();
        Log.i(TAG, "scan started=" + started);
        handler.postDelayed(new Runnable() { public void run() { showNetworks(); } }, 4000);
    }

    private String connectedLine() {
        String now = currentSsid();
        return now == null ? "" : "Connected to " + now + ".  ";
    }

    private String currentSsid() {
        WifiInfo info = wifi.getConnectionInfo();
        if (info == null || info.getNetworkId() == -1 || info.getSSID() == null) return null;
        String s = unquote(info.getSSID());
        return s.length() == 0 || s.equals("<unknown ssid>") ? null : s;
    }

    private void showNetworks() {
        List<ScanResult> found;
        try { found = wifi.getScanResults(); } catch (SecurityException e) { found = null; Log.w(TAG, "scan results refused", e); }
        // one row per name, strongest signal wins
        Map<String, ScanResult> best = new HashMap<String, ScanResult>();
        if (found != null) {
            for (ScanResult r : found) {
                if (r.SSID == null || r.SSID.length() == 0) continue;
                ScanResult b = best.get(r.SSID);
                if (b == null || r.level > b.level) best.put(r.SSID, r);
            }
        }
        List<ScanResult> rows = new ArrayList<ScanResult>(best.values());
        Collections.sort(rows, new Comparator<ScanResult>() {
            public int compare(ScanResult a, ScanResult b) { return b.level - a.level; }
        });
        Log.i(TAG, "networks shown=" + rows.size() + " raw=" + (found == null ? -1 : found.size()));

        list.removeAllViews();
        String now = currentSsid();
        for (final ScanResult r : rows) {
            final boolean open = !(r.capabilities.contains("WPA") || r.capabilities.contains("WEP") || r.capabilities.contains("EAP"));
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(dp(22), dp(18), dp(22), dp(18));
            row.setBackgroundColor(Color.WHITE);
            row.setClickable(true);
            TextView name = text(r.SSID, 28, INK, false);
            row.addView(name, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            String note = (r.SSID.equals(now) ? "Connected   " : "") + strength(r.level) + (open ? "   No password" : "");
            row.addView(text(note, 20, GREEN, false));
            row.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { choose(r.SSID, open); } });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.bottomMargin = dp(8);
            list.addView(row, lp);
        }
        if (rows.isEmpty()) say(connectedLine() + "No networks found yet. Tap \u201cLook again\u201d.");
        else say(connectedLine() + "Tap the name of your Wi-Fi.");
    }

    private static String strength(int level) {
        int bars = WifiManager.calculateSignalLevel(level, 4);
        return bars >= 3 ? "Strong" : bars == 2 ? "Good" : bars == 1 ? "Fair" : "Weak";
    }

    private void choose(final String ssid, boolean open) {
        if (open) { connect(ssid, null); return; }
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(28), dp(12), dp(28), 0);
        final EditText pass = new EditText(this);
        pass.setTextSize(TypedValue.COMPLEX_UNIT_SP, 26);
        pass.setHint("Wi-Fi password");
        pass.setSingleLine(true);
        // shown as typed by default: easier than dots for someone typing a long password once
        pass.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        box.addView(pass);
        CheckBox hide = new CheckBox(this);
        hide.setText("Hide the password as I type");
        hide.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        hide.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            public void onCheckedChanged(CompoundButton b, boolean on) {
                pass.setInputType(InputType.TYPE_CLASS_TEXT | (on ? InputType.TYPE_TEXT_VARIATION_PASSWORD : InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD) | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
                pass.setSelection(pass.getText().length());
            }
        });
        box.addView(hide);

        AlertDialog d = new AlertDialog.Builder(this)
                .setTitle("Password for " + ssid)
                .setView(box)
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Connect", new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface dialog, int which) { connect(ssid, pass.getText().toString()); }
                })
                .create();
        d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
        d.show();
        pass.requestFocus();
    }

    private void connect(final String ssid, String password) {
        if (password != null && password.length() < 8) { say("That password is too short. Wi-Fi passwords have at least 8 characters."); return; }
        final int before = wifi.getConnectionInfo() == null ? -1 : wifi.getConnectionInfo().getNetworkId();

        WifiConfiguration c = new WifiConfiguration();
        c.SSID = "\"" + ssid + "\"";
        if (password == null) c.allowedKeyManagement.set(WifiConfiguration.KeyMgmt.NONE);
        else c.preSharedKey = "\"" + password + "\"";
        int id = wifi.addNetwork(c);
        boolean ours = id != -1;
        if (id == -1) {
            // Android will not let one app change a network another app saved. If this
            // name is already saved on the frame, simply switch to it.
            List<WifiConfiguration> known = wifi.getConfiguredNetworks();
            if (known != null) for (WifiConfiguration k : known) if (k.SSID != null && unquote(k.SSID).equals(ssid)) id = k.networkId;
            Log.i(TAG, "addNetwork refused; existing id=" + id);
        }
        if (id == -1) { say("The porch could not save that network. Please tell the family."); return; }

        final int newId = id;
        final boolean added = ours;
        say("Connecting to " + ssid + "\u2026");
        wifi.disconnect();
        wifi.enableNetwork(newId, true);
        wifi.reconnect();

        final long start = System.currentTimeMillis();
        handler.postDelayed(new Runnable() {
            public void run() {
                if (isOn(ssid)) {
                    wifi.saveConfiguration();
                    say("Connected to " + ssid + ". Going back to the porch\u2026");
                    Log.i(TAG, "connected to chosen network");
                    handler.postDelayed(new Runnable() { public void run() { finish(); } }, 1800);
                } else if (System.currentTimeMillis() - start > 25000) {
                    Log.i(TAG, "connect failed; restoring previous network " + before);
                    if (added) wifi.removeNetwork(newId);
                    List<WifiConfiguration> known = wifi.getConfiguredNetworks();
                    if (known != null) for (WifiConfiguration k : known) wifi.enableNetwork(k.networkId, false);
                    if (before != -1) wifi.enableNetwork(before, true);
                    wifi.reconnect();
                    say("That did not work. Check the password and try again.");
                } else handler.postDelayed(this, 1000);
            }
        }, 1500);
    }

    private boolean isOn(String ssid) {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        NetworkInfo n = cm == null ? null : cm.getActiveNetworkInfo();
        String now = currentSsid();
        return n != null && n.isConnected() && n.getType() == ConnectivityManager.TYPE_WIFI && ssid.equals(now);
    }

    private static String unquote(String s) {
        return s.length() >= 2 && s.startsWith("\"") && s.endsWith("\"") ? s.substring(1, s.length() - 1) : s;
    }

    private void say(String s) { status.setText(s); }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.SERIF, Typeface.BOLD);
        return t;
    }

    private Button button(String s, boolean main) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        b.setTextColor(main ? PAPER : INK);
        b.setBackgroundColor(main ? GREEN : BRASS);
        b.setPadding(dp(22), dp(12), dp(22), dp(12));
        return b;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
