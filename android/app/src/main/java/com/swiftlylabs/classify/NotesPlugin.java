package com.swiftlylabs.classify;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.swiftlylabs.classify.db.AppDatabase;
import com.swiftlylabs.classify.db.Note;
import com.swiftlylabs.classify.db.NoteDao;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Notes")
public class NotesPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private NoteDao dao() {
        return AppDatabase.getInstance(getContext()).noteDao();
    }

    private long requireUserId(PluginCall call) {
        try {
            return call.getData().getLong("userId");
        } catch (Exception e) {
            return -1;
        }
    }

    private long requireId(PluginCall call) {
        try {
            return call.getData().getLong("id");
        } catch (Exception e) {
            return -1;
        }
    }

    @PluginMethod
    public void getNotes(PluginCall call) {
        long userId = requireUserId(call);
        if (userId == -1) { call.reject("userId required"); return; }

        executor.execute(() -> {
            List<Note> notes = dao().findByUser(userId);
            JSArray arr = new JSArray();
            for (Note n : notes) arr.put(noteJson(n));
            JSObject result = new JSObject();
            result.put("notes", arr);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void createNote(PluginCall call) {
        long userId = requireUserId(call);
        if (userId == -1) { call.reject("userId required"); return; }

        String title = call.getString("title", "Notiță nouă");
        if (title == null || title.trim().isEmpty()) title = "Notiță nouă";
        String subject = call.getString("subject", "");
        String subjectColor = call.getString("subjectColor", "#7C3AED");
        String subjectBg = call.getString("subjectBg", "#EDE9FE");
        String tags = call.getString("tags", "[]");
        String strokesJson = call.getString("strokesJson", "[]");

        int virtualHeight;
        try { virtualHeight = call.getData().getInt("virtualHeight"); } catch (Exception e) { virtualHeight = 0; }
        final int finalVirtualHeight = virtualHeight;
        final String finalTitle = title;
        executor.execute(() -> {
            try {
                Note note = new Note();
                note.userId = userId;
                note.title = finalTitle;
                note.subject = subject;
                note.subjectColor = subjectColor;
                note.subjectBg = subjectBg;
                note.tags = tags;
                note.strokesJson = strokesJson;
                note.virtualHeight = finalVirtualHeight;
                note.bookmarked = false;
                long now = System.currentTimeMillis();
                note.createdAt = now;
                note.updatedAt = now;
                note.id = dao().insert(note);
                call.resolve(noteJson(note));
            } catch (Exception e) {
                call.reject(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void updateNote(PluginCall call) {
        long id = requireId(call);
        long userId = requireUserId(call);
        if (id == -1 || userId == -1) { call.reject("id and userId required"); return; }

        executor.execute(() -> {
            Note note = dao().findById(id);
            if (note == null || note.userId != userId) { call.reject("Note not found"); return; }

            if (call.hasOption("title")) {
                String t = call.getString("title", "Notiță nouă");
                note.title = (t == null || t.trim().isEmpty()) ? "Notiță nouă" : t;
            }
            if (call.hasOption("subject")) note.subject = call.getString("subject");
            if (call.hasOption("subjectColor")) note.subjectColor = call.getString("subjectColor");
            if (call.hasOption("subjectBg")) note.subjectBg = call.getString("subjectBg");
            if (call.hasOption("tags")) note.tags = call.getString("tags");
            if (call.hasOption("strokesJson")) note.strokesJson = call.getString("strokesJson");
            if (call.hasOption("bookmarked")) note.bookmarked = Boolean.TRUE.equals(call.getBoolean("bookmarked"));
            if (call.hasOption("virtualHeight")) { try { note.virtualHeight = call.getData().getInt("virtualHeight"); } catch (Exception ignored) {} }
            note.updatedAt = System.currentTimeMillis();

            dao().update(note);
            call.resolve(noteJson(note));
        });
    }

    @PluginMethod
    public void deleteNote(PluginCall call) {
        long id = requireId(call);
        long userId = requireUserId(call);
        if (id == -1 || userId == -1) { call.reject("id and userId required"); return; }

        executor.execute(() -> {
            dao().delete(id, userId);
            call.resolve();
        });
    }

    private JSObject noteJson(Note n) {
        JSObject obj = new JSObject();
        obj.put("id", n.id);
        obj.put("userId", n.userId);
        obj.put("title", n.title);
        obj.put("subject", n.subject);
        obj.put("subjectColor", n.subjectColor);
        obj.put("subjectBg", n.subjectBg);
        obj.put("tags", n.tags);
        obj.put("bookmarked", n.bookmarked);
        obj.put("strokesJson", n.strokesJson);
        obj.put("createdAt", n.createdAt);
        obj.put("updatedAt", n.updatedAt);
        obj.put("virtualHeight", n.virtualHeight);
        return obj;
    }
}
