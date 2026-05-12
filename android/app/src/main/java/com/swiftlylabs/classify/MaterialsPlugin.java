package com.swiftlylabs.classify;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.swiftlylabs.classify.db.AppDatabase;
import com.swiftlylabs.classify.db.Link;
import com.swiftlylabs.classify.db.LinkDao;
import com.swiftlylabs.classify.db.Material;
import com.swiftlylabs.classify.db.MaterialDao;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Materials")
public class MaterialsPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private MaterialDao materialDao() { return AppDatabase.getInstance(getContext()).materialDao(); }
    private LinkDao linkDao() { return AppDatabase.getInstance(getContext()).linkDao(); }

    private long requireUserId(PluginCall call) {
        try { return call.getData().getLong("userId"); } catch (Exception e) { return -1; }
    }

    private long requireId(PluginCall call) {
        try { return call.getData().getLong("id"); } catch (Exception e) { return -1; }
    }

    // ── Files ──────────────────────────────────────────────────────────────

    @PluginMethod
    public void pickFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                "application/pdf",
                "application/msword",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "application/vnd.ms-powerpoint",
                "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                "application/zip",
                "image/*",
        });
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        startActivityForResult(call, intent, "handleFilePicked");
    }

    @ActivityCallback
    private void handleFilePicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("No file selected");
            return;
        }

        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }
        long subjectId;
        try { subjectId = call.getData().getLong("subjectId"); } catch (Exception e) { subjectId = 0; }
        final long finalSubjectId = subjectId;

        Uri uri = result.getData().getData();
        if (uri == null) { call.reject("No URI"); return; }

        executor.execute(() -> {
            try {
                // resolve display name + size
                String displayName = "file";
                long sizeBytes = 0;
                try (Cursor cursor = getContext().getContentResolver().query(uri,
                        new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, null, null, null)) {
                    if (cursor != null && cursor.moveToFirst()) {
                        displayName = cursor.getString(0);
                        sizeBytes = cursor.getLong(1);
                    }
                }

                // copy to app-private dir
                File dir = new File(getContext().getFilesDir(), "materials");
                dir.mkdirs();
                File dest = new File(dir, System.currentTimeMillis() + "_" + displayName);
                try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                     FileOutputStream out = new FileOutputStream(dest)) {
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
                }

                String mimeType = getContext().getContentResolver().getType(uri);
                if (mimeType == null) {
                    String ext = MimeTypeMap.getFileExtensionFromUrl(displayName);
                    mimeType = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                }

                Material m = new Material();
                m.userId = uid;
                m.subjectId = finalSubjectId;
                m.title = displayName;
                m.fileName = displayName;
                m.filePath = dest.getAbsolutePath();
                m.mimeType = mimeType != null ? mimeType : "application/octet-stream";
                m.sizeBytes = sizeBytes;
                m.createdAt = System.currentTimeMillis();
                m.id = materialDao().insert(m);
                call.resolve(materialJson(m));
            } catch (Exception e) {
                call.reject(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void getMaterials(PluginCall call) {
        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }

        executor.execute(() -> {
            List<Material> list = materialDao().findByUser(uid);
            JSArray arr = new JSArray();
            for (Material m : list) arr.put(materialJson(m));
            JSObject result = new JSObject();
            result.put("materials", arr);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void deleteMaterial(PluginCall call) {
        long id = requireId(call);
        long uid = requireUserId(call);
        if (id == -1 || uid == -1) { call.reject("id and userId required"); return; }

        executor.execute(() -> {
            Material m = materialDao().findById(id);
            if (m != null) {
                new File(m.filePath).delete();
                materialDao().delete(id, uid);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void openFile(PluginCall call) {
        long id = requireId(call);
        if (id == -1) { call.reject("id required"); return; }

        executor.execute(() -> {
            Material m = materialDao().findById(id);
            if (m == null) { call.reject("Not found"); return; }
            try {
                Uri uri = androidx.core.content.FileProvider.getUriForFile(
                        getContext(),
                        getContext().getPackageName() + ".fileprovider",
                        new File(m.filePath));
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(uri, m.mimeType);
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
                call.resolve();
            } catch (Exception e) {
                call.reject("Cannot open file: " + e.getMessage());
            }
        });
    }

    // ── Links ──────────────────────────────────────────────────────────────

    @PluginMethod
    public void addLink(PluginCall call) {
        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }
        String url = call.getString("url", "").trim();
        if (url.isEmpty()) { call.reject("url required"); return; }
        String title = call.getString("title", url).trim();
        String description = call.getString("description", "");
        long subjectId;
        try { subjectId = call.getData().getLong("subjectId"); } catch (Exception e) { subjectId = 0; }
        final long finalSubjectId = subjectId;
        final String finalDescription = description;

        executor.execute(() -> {
            try {
                Link lnk = new Link();
                lnk.userId = uid;
                lnk.title = title.isEmpty() ? url : title;
                lnk.url = url;
                lnk.description = finalDescription;
                lnk.subjectId = finalSubjectId;
                lnk.createdAt = System.currentTimeMillis();
                lnk.id = linkDao().insert(lnk);
                call.resolve(linkJson(lnk));
            } catch (Exception e) {
                call.reject(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void getLinks(PluginCall call) {
        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }

        executor.execute(() -> {
            List<Link> list = linkDao().findByUser(uid);
            JSArray arr = new JSArray();
            for (Link lnk : list) arr.put(linkJson(lnk));
            JSObject result = new JSObject();
            result.put("links", arr);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void deleteLink(PluginCall call) {
        long id = requireId(call);
        long uid = requireUserId(call);
        if (id == -1 || uid == -1) { call.reject("id and userId required"); return; }

        executor.execute(() -> {
            linkDao().delete(id, uid);
            call.resolve();
        });
    }

    // ── JSON helpers ───────────────────────────────────────────────────────

    private JSObject materialJson(Material m) {
        JSObject obj = new JSObject();
        obj.put("id", m.id);
        obj.put("userId", m.userId);
        obj.put("subjectId", m.subjectId);
        obj.put("title", m.title);
        obj.put("fileName", m.fileName);
        obj.put("filePath", m.filePath);
        obj.put("mimeType", m.mimeType);
        obj.put("sizeBytes", m.sizeBytes);
        obj.put("createdAt", m.createdAt);
        return obj;
    }

    private JSObject linkJson(Link lnk) {
        JSObject obj = new JSObject();
        obj.put("id", lnk.id);
        obj.put("userId", lnk.userId);
        obj.put("subjectId", lnk.subjectId);
        obj.put("title", lnk.title);
        obj.put("url", lnk.url);
        obj.put("description", lnk.description != null ? lnk.description : "");
        obj.put("createdAt", lnk.createdAt);
        return obj;
    }
}
