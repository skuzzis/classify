package com.swiftlylabs.classify;

import android.Manifest;
import android.content.pm.PackageManager;
import android.media.MediaRecorder;
import android.os.Build;

import androidx.core.app.ActivityCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.swiftlylabs.classify.db.AppDatabase;
import com.swiftlylabs.classify.db.Recording;
import com.swiftlylabs.classify.db.RecordingDao;

import java.io.File;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Recordings")
public class RecordingsPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private MediaRecorder recorder = null;
    private String currentFilePath = null;
    private long recordingStartMs = 0;

    private RecordingDao dao() {
        return AppDatabase.getInstance(getContext()).recordingDao();
    }

    private long userId(PluginCall call) {
        try { return call.getData().getLong("userId"); } catch (Exception e) { return -1; }
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (ActivityCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED) {
            JSObject r = new JSObject(); r.put("granted", true); call.resolve(r);
            return;
        }
        ActivityCompat.requestPermissions(getActivity(),
                new String[]{Manifest.permission.RECORD_AUDIO}, 101);
        JSObject r = new JSObject(); r.put("granted", false); call.resolve(r);
    }

    @PluginMethod
    public void startRecording(PluginCall call) {
        if (ActivityCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            call.reject("RECORD_AUDIO permission not granted");
            return;
        }
        if (recorder != null) { call.reject("Already recording"); return; }

        File dir = getContext().getFilesDir();
        File file = new File(dir, "rec_" + System.currentTimeMillis() + ".m4a");
        currentFilePath = file.getAbsolutePath();
        recordingStartMs = System.currentTimeMillis();

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                recorder = new MediaRecorder(getContext());
            } else {
                recorder = new MediaRecorder();
            }
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            recorder.setAudioSamplingRate(44100);
            recorder.setAudioEncodingBitRate(128000);
            recorder.setOutputFile(currentFilePath);
            recorder.prepare();
            recorder.start();
            call.resolve();
        } catch (Exception e) {
            recorder = null;
            currentFilePath = null;
            call.reject("Failed to start recording: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopRecording(PluginCall call) {
        if (recorder == null) { call.reject("Not recording"); return; }

        long uid = userId(call);
        if (uid == -1) { call.reject("userId required"); return; }

        String title = call.getString("title", "Înregistrare nouă");
        if (title == null || title.trim().isEmpty()) title = "Înregistrare nouă";
        String subject = call.getString("subject", "");
        long durationMs = System.currentTimeMillis() - recordingStartMs;
        String filePath = currentFilePath;

        try {
            recorder.stop();
            recorder.release();
        } catch (Exception e) {
            // ignore stop errors
        }
        recorder = null;
        currentFilePath = null;

        final String finalTitle = title;
        final long finalDuration = durationMs;
        executor.execute(() -> {
            try {
                Recording rec = new Recording();
                rec.userId = uid;
                rec.title = finalTitle;
                rec.subject = subject;
                rec.filePath = filePath;
                rec.durationMs = finalDuration;
                rec.createdAt = System.currentTimeMillis();
                rec.id = dao().insert(rec);
                call.resolve(recJson(rec));
            } catch (Exception e) {
                call.reject(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void getRecordings(PluginCall call) {
        long uid = userId(call);
        if (uid == -1) { call.reject("userId required"); return; }

        executor.execute(() -> {
            List<Recording> list = dao().findByUser(uid);
            JSArray arr = new JSArray();
            for (Recording r : list) arr.put(recJson(r));
            JSObject result = new JSObject();
            result.put("recordings", arr);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void deleteRecording(PluginCall call) {
        long uid = userId(call);
        long id;
        try { id = call.getData().getLong("id"); } catch (Exception e) { call.reject("id required"); return; }
        if (uid == -1) { call.reject("userId required"); return; }

        executor.execute(() -> {
            Recording rec = dao().findById(id);
            if (rec != null) {
                new File(rec.filePath).delete();
                dao().delete(id, uid);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void getAudioUri(PluginCall call) {
        long id;
        try { id = call.getData().getLong("id"); } catch (Exception e) { call.reject("id required"); return; }

        executor.execute(() -> {
            Recording rec = dao().findById(id);
            if (rec == null) { call.reject("Not found"); return; }
            try {
                java.io.File f = new java.io.File(rec.filePath);
                byte[] bytes = new byte[(int) f.length()];
                java.io.FileInputStream fis = new java.io.FileInputStream(f);
                fis.read(bytes);
                fis.close();
                String b64 = android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP);
                JSObject result = new JSObject();
                result.put("uri", "data:audio/mp4;base64," + b64);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Failed to read audio: " + e.getMessage());
            }
        });
    }

    private JSObject recJson(Recording r) {
        JSObject obj = new JSObject();
        obj.put("id", r.id);
        obj.put("userId", r.userId);
        obj.put("title", r.title);
        obj.put("subject", r.subject);
        obj.put("filePath", r.filePath);
        obj.put("durationMs", r.durationMs);
        obj.put("createdAt", r.createdAt);
        return obj;
    }
}
