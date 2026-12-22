package com.porchlight.shell;

import android.content.Context;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.util.Base64;
import android.util.Log;

import java.io.ByteArrayOutputStream;

/**
 * Records from the USB microphone. The frame has no microphone of its own, and when a
 * web page asks for one Android hands it the dead built-in input. An app can name the
 * device it wants, so the shell does the recording and passes the result to the page.
 */
class NativeMic {
    static final String TAG = "PorchMic";
    static final int RATE = 22050, MAX_SECONDS = 95;

    private final Context ctx;
    private AudioRecord rec;
    private Thread thread;
    private volatile boolean running;
    private ByteArrayOutputStream pcm;
    private volatile int peak;
    private String using = "none";

    NativeMic(Context c) { ctx = c; }

    /** Is a USB microphone plugged in right now? */
    AudioDeviceInfo usbMic() {
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_INPUTS)) {
            if (d.getType() == AudioDeviceInfo.TYPE_USB_DEVICE || d.getType() == AudioDeviceInfo.TYPE_USB_HEADSET) return d;
        }
        return null;
    }

    /** Starts recording. Returns "usb", "builtin" (no USB microphone found) or "error: ...". */
    synchronized String start() {
        if (running) return using;
        try {
            int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            final int size = Math.max(min, RATE);     // about half a second
            rec = new AudioRecord(MediaRecorder.AudioSource.MIC, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size * 2);
            AudioDeviceInfo usb = usbMic();
            if (usb != null) rec.setPreferredDevice(usb);
            using = usb != null ? "usb" : "builtin";
            if (rec.getState() != AudioRecord.STATE_INITIALIZED) { rec.release(); rec = null; return "error: could not open the microphone"; }
            pcm = new ByteArrayOutputStream();
            peak = 0;
            running = true;
            rec.startRecording();
            thread = new Thread(new Runnable() {
                public void run() {
                    byte[] buf = new byte[size];
                    int limit = RATE * 2 * MAX_SECONDS;
                    while (running && pcm.size() < limit) {
                        int n = rec.read(buf, 0, buf.length);
                        if (n <= 0) continue;
                        pcm.write(buf, 0, n);
                        for (int i = 0; i + 1 < n; i += 2) {
                            int v = Math.abs((short) ((buf[i] & 0xff) | (buf[i + 1] << 8)));
                            if (v > peak) peak = v;
                        }
                    }
                }
            }, "porch-mic");
            thread.start();
            Log.i(TAG, "recording started using=" + using + (usb != null ? " (" + usb.getProductName() + ")" : ""));
            return using;
        } catch (Exception e) {
            Log.w(TAG, "start failed", e);
            running = false;
            return "error: " + e.getMessage();
        }
    }

    /** Stops and returns the recording as a WAV file in base64, or "" if there is nothing. */
    synchronized String stop() {
        if (!running) return "";
        running = false;
        try { thread.join(1500); } catch (InterruptedException e) { /* carry on */ }
        try { rec.stop(); } catch (Exception e) { /* carry on */ }
        AudioDeviceInfo routed = rec.getRoutedDevice();
        rec.release();
        rec = null;
        byte[] data = pcm.toByteArray();
        pcm = null;
        Log.i(TAG, "recording stopped bytes=" + data.length + " peak=" + peak + " of 32767 routed="
                + (routed == null ? "unknown" : routed.getProductName() + " type " + routed.getType()));
        if (data.length == 0) return "";
        // test build: the loudest moment in each half second, to tell speech from a quiet room
        StringBuilder halves = new StringBuilder();
        for (int at = 0; at < data.length; at += RATE) {
            int p = 0;
            for (int i = at; i + 1 < Math.min(at + RATE, data.length); i += 2) {
                int v = Math.abs((short) ((data[i] & 0xff) | (data[i + 1] << 8)));
                if (v > p) p = v;
            }
            halves.append(p).append(' ');
        }
        Log.i(TAG, "loudness by half second: " + halves);
        // A small USB microphone across the room records quietly. Bring the loudest moment
        // up to nearly full volume (at most 10 times louder, so a silent room is not turned into hiss).
        if (peak > 0) {
            float gain = Math.min(10f, 29000f / peak);
            if (gain > 1.05f) {
                for (int i = 0; i + 1 < data.length; i += 2) {
                    int v = Math.round(((short) ((data[i] & 0xff) | (data[i + 1] << 8))) * gain);
                    if (v > 32767) v = 32767; else if (v < -32768) v = -32768;
                    data[i] = (byte) v;
                    data[i + 1] = (byte) (v >> 8);
                }
            }
            Log.i(TAG, "made louder by x" + gain);
        }
        byte[] wav = new byte[44 + data.length];
        header(wav, data.length);
        System.arraycopy(data, 0, wav, 44, data.length);
        return Base64.encodeToString(wav, Base64.NO_WRAP);
    }

    int peak() { return peak; }

    private static void header(byte[] h, int n) {
        put(h, 0, "RIFF"); le32(h, 4, 36 + n); put(h, 8, "WAVE"); put(h, 12, "fmt ");
        le32(h, 16, 16); le16(h, 20, 1); le16(h, 22, 1); le32(h, 24, RATE); le32(h, 28, RATE * 2);
        le16(h, 32, 2); le16(h, 34, 16); put(h, 36, "data"); le32(h, 40, n);
    }
    private static void put(byte[] b, int at, String s) { for (int i = 0; i < s.length(); i++) b[at + i] = (byte) s.charAt(i); }
    private static void le32(byte[] b, int at, int v) { b[at] = (byte) v; b[at + 1] = (byte) (v >> 8); b[at + 2] = (byte) (v >> 16); b[at + 3] = (byte) (v >> 24); }
    private static void le16(byte[] b, int at, int v) { b[at] = (byte) v; b[at + 1] = (byte) (v >> 8); }
}
