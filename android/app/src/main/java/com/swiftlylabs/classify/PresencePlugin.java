package com.swiftlylabs.classify;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.swiftlylabs.classify.db.AppDatabase;
import com.swiftlylabs.classify.db.PresenceRecord;
import com.swiftlylabs.classify.db.PresenceRecordDao;
import com.swiftlylabs.classify.db.PresenceSession;
import com.swiftlylabs.classify.db.PresenceSessionDao;
import com.swiftlylabs.classify.db.User;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Presence")
public class PresencePlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private static final long WINDOW_MS = 30_000L; // 30 seconds

    private PresenceSessionDao sessionDao() {
        return AppDatabase.getInstance(getContext()).presenceSessionDao();
    }

    private PresenceRecordDao recordDao() {
        return AppDatabase.getInstance(getContext()).presenceRecordDao();
    }

    private long requireLong(PluginCall call, String key) {
        try { return call.getData().getLong(key); } catch (Exception e) { return -1; }
    }

    // Generate the time-window token for a given secret + window index
    private String makeToken(String secret, long window) {
        return secret + ":" + window;
    }

    // Current window index (epoch / 30s)
    private long currentWindow() {
        return System.currentTimeMillis() / WINDOW_MS;
    }

    // ── Teacher: start session ────────────────────────────────────────────────

    @PluginMethod
    public void startSession(PluginCall call) {
        long teacherId = requireLong(call, "teacherId");
        long subjectId = requireLong(call, "subjectId");
        String subjectName = call.getString("subjectName", "");
        String label = call.getString("label", "Prezență");
        if (teacherId == -1 || subjectId == -1) { call.reject("teacherId and subjectId required"); return; }

        executor.execute(() -> {
            try {
                // End any existing active session for this subject
                PresenceSession existing = sessionDao().findActiveBySubject(subjectId);
                if (existing != null) sessionDao().endSession(existing.id, System.currentTimeMillis());

                PresenceSession session = new PresenceSession();
                session.teacherId = teacherId;
                session.subjectId = subjectId;
                session.subjectName = subjectName;
                session.label = label;
                session.secret = UUID.randomUUID().toString().replace("-", "").substring(0, 16);
                session.startedAt = System.currentTimeMillis();
                session.endedAt = 0;
                session.id = sessionDao().insert(session);

                call.resolve(sessionJson(session, currentWindow()));
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        });
    }

    // ── Teacher: get current token for display ────────────────────────────────

    @PluginMethod
    public void getToken(PluginCall call) {
        long sessionId = requireLong(call, "sessionId");
        if (sessionId == -1) { call.reject("sessionId required"); return; }

        executor.execute(() -> {
            PresenceSession session = sessionDao().findById(sessionId);
            if (session == null || session.endedAt != 0) { call.reject("Session not found or ended"); return; }
            long window = currentWindow();
            JSObject res = new JSObject();
            res.put("token", makeToken(session.secret, window));
            res.put("window", window);
            res.put("expiresInMs", WINDOW_MS - (System.currentTimeMillis() % WINDOW_MS));
            call.resolve(res);
        });
    }

    // ── Teacher: end session ──────────────────────────────────────────────────

    @PluginMethod
    public void endSession(PluginCall call) {
        long sessionId = requireLong(call, "sessionId");
        long teacherId = requireLong(call, "teacherId");
        if (sessionId == -1 || teacherId == -1) { call.reject("sessionId and teacherId required"); return; }

        executor.execute(() -> {
            PresenceSession session = sessionDao().findById(sessionId);
            if (session == null || session.teacherId != teacherId) { call.reject("Not found"); return; }
            sessionDao().endSession(sessionId, System.currentTimeMillis());
            call.resolve();
        });
    }

    // ── Teacher: list sessions for subject ───────────────────────────────────

    @PluginMethod
    public void getSessions(PluginCall call) {
        long teacherId = requireLong(call, "teacherId");
        if (teacherId == -1) { call.reject("teacherId required"); return; }

        executor.execute(() -> {
            List<PresenceSession> sessions = sessionDao().findByTeacher(teacherId);
            JSArray arr = new JSArray();
            long window = currentWindow();
            for (PresenceSession s : sessions) arr.put(sessionJson(s, window));
            JSObject res = new JSObject();
            res.put("sessions", arr);
            call.resolve(res);
        });
    }

    // ── Teacher: get attendance for a session ────────────────────────────────

    @PluginMethod
    public void getAttendance(PluginCall call) {
        long sessionId = requireLong(call, "sessionId");
        if (sessionId == -1) { call.reject("sessionId required"); return; }

        executor.execute(() -> {
            List<PresenceRecord> records = recordDao().findBySession(sessionId);
            JSArray arr = new JSArray();
            for (PresenceRecord r : records) arr.put(recordJson(r));
            JSObject res = new JSObject();
            res.put("records", arr);
            res.put("count", records.size());
            call.resolve(res);
        });
    }

    // ── Student: mark presence by scanning token ──────────────────────────────

    @PluginMethod
    public void markPresence(PluginCall call) {
        long studentId = requireLong(call, "studentId");
        String scannedToken = call.getString("token", "");
        String studentName = call.getString("studentName", "");
        if (studentId == -1 || scannedToken.isEmpty()) { call.reject("studentId and token required"); return; }

        executor.execute(() -> {
            try {
                // Token format: "secret:window"
                int colon = scannedToken.lastIndexOf(':');
                if (colon < 0) { call.reject("Token format invalid"); return; }
                String secret = scannedToken.substring(0, colon);
                long scannedWindow;
                try {
                    scannedWindow = Long.parseLong(scannedToken.substring(colon + 1));
                } catch (NumberFormatException e) {
                    call.reject("Token window invalid");
                    return;
                }

                long nowWindow = currentWindow();
                // Accept current or previous window (up to 1 window tolerance = 60s grace)
                if (Math.abs(nowWindow - scannedWindow) > 1) {
                    call.reject("QR code expirat. Cere profesorului să îl afișeze din nou.");
                    return;
                }

                // Find active session matching this secret
                // We can't query by secret directly so scan teacher sessions — but we need to find by secret
                // Use raw query via DAO
                PresenceSession session = sessionDao().findBySecret(secret);
                if (session == null) { call.reject("Sesiune invalidă"); return; }
                if (session.endedAt != 0) { call.reject("Sesiunea s-a încheiat"); return; }

                // Check already marked
                PresenceRecord existing = recordDao().findBySessionAndStudent(session.id, studentId);
                if (existing != null) {
                    JSObject res = new JSObject();
                    res.put("alreadyMarked", true);
                    res.put("sessionId", session.id);
                    res.put("subjectName", session.subjectName);
                    res.put("label", session.label);
                    call.resolve(res);
                    return;
                }

                PresenceRecord record = new PresenceRecord();
                record.sessionId = session.id;
                record.studentId = studentId;
                record.studentName = studentName;
                record.markedAt = System.currentTimeMillis();
                recordDao().insert(record);

                JSObject res = new JSObject();
                res.put("alreadyMarked", false);
                res.put("sessionId", session.id);
                res.put("subjectName", session.subjectName);
                res.put("label", session.label);
                call.resolve(res);
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        });
    }

    // ── Student: check presence for a session ────────────────────────────────

    @PluginMethod
    public void checkPresence(PluginCall call) {
        long sessionId = requireLong(call, "sessionId");
        long studentId = requireLong(call, "studentId");
        if (sessionId == -1 || studentId == -1) { call.reject("sessionId and studentId required"); return; }

        executor.execute(() -> {
            PresenceRecord r = recordDao().findBySessionAndStudent(sessionId, studentId);
            JSObject res = new JSObject();
            res.put("present", r != null);
            call.resolve(res);
        });
    }

    // ── JSON helpers ──────────────────────────────────────────────────────────

    private JSObject sessionJson(PresenceSession s, long currentWindow) {
        JSObject obj = new JSObject();
        obj.put("id", s.id);
        obj.put("teacherId", s.teacherId);
        obj.put("subjectId", s.subjectId);
        obj.put("subjectName", s.subjectName != null ? s.subjectName : "");
        obj.put("label", s.label != null ? s.label : "");
        obj.put("secret", s.secret);
        obj.put("startedAt", s.startedAt);
        obj.put("endedAt", s.endedAt);
        obj.put("active", s.endedAt == 0);
        obj.put("currentToken", makeToken(s.secret, currentWindow));
        obj.put("expiresInMs", WINDOW_MS - (System.currentTimeMillis() % WINDOW_MS));
        return obj;
    }

    private JSObject recordJson(PresenceRecord r) {
        JSObject obj = new JSObject();
        obj.put("id", r.id);
        obj.put("sessionId", r.sessionId);
        obj.put("studentId", r.studentId);
        obj.put("studentName", r.studentName != null ? r.studentName : "");
        obj.put("markedAt", r.markedAt);
        return obj;
    }
}
