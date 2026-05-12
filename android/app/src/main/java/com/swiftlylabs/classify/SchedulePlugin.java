package com.swiftlylabs.classify;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.swiftlylabs.classify.db.AppDatabase;
import com.swiftlylabs.classify.db.Enrollment;
import com.swiftlylabs.classify.db.EnrollmentDao;
import com.swiftlylabs.classify.db.ScheduleEntry;
import com.swiftlylabs.classify.db.ScheduleEntryDao;
import com.swiftlylabs.classify.db.Subject;
import com.swiftlylabs.classify.db.SubjectDao;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Schedule")
public class SchedulePlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private ScheduleEntryDao dao() {
        return AppDatabase.getInstance(getContext()).scheduleEntryDao();
    }

    private EnrollmentDao enrollDao() {
        return AppDatabase.getInstance(getContext()).enrollmentDao();
    }

    private SubjectDao subjectDao() {
        return AppDatabase.getInstance(getContext()).subjectDao();
    }

    private long requireLong(PluginCall call, String key) {
        try { return call.getData().getLong(key); } catch (Exception e) { return -1; }
    }

    // ── Teacher: add entry → fans out to all enrolled students ───────────────

    @PluginMethod
    public void addEntry(PluginCall call) {
        long uid = requireLong(call, "userId");
        if (uid == -1) { call.reject("userId required"); return; }

        String startTime = call.getString("startTime", "").trim();
        String endTime = call.getString("endTime", "").trim();
        if (startTime.isEmpty() || endTime.isEmpty()) { call.reject("startTime and endTime required"); return; }

        boolean isTeacher = Boolean.TRUE.equals(call.getBoolean("isTeacher", false));
        long subjectId = requireLong(call, "subjectId");

        executor.execute(() -> {
            try {
                // Build prototype entry
                ScheduleEntry proto = new ScheduleEntry();
                proto.subjectId = subjectId < 0 ? 0 : subjectId;
                proto.subjectName = call.getString("subjectName", "");
                proto.subjectColor = call.getString("subjectColor", "#7C3AED");
                proto.subjectBg = call.getString("subjectBg", "#EDE9FE");
                proto.dayOfWeek = call.getInt("dayOfWeek", 0);
                proto.startTime = startTime;
                proto.endTime = endTime;
                proto.room = call.getString("room", "");
                proto.professor = call.getString("professor", "");
                proto.recurrence = call.getString("recurrence", "weekly");
                proto.weekParity = call.getInt("weekParity", 0);
                proto.createdAt = System.currentTimeMillis();

                // Insert for the requesting user (teacher or student)
                proto.userId = uid;
                proto.id = dao().insert(proto);
                JSObject result = entryJson(proto);

                // If teacher adding for a subject, fan out to enrolled students
                if (isTeacher && proto.subjectId > 0) {
                    List<Enrollment> enrollments = enrollDao().findBySubject(proto.subjectId);
                    for (Enrollment en : enrollments) {
                        if (en.studentId == uid) continue; // skip if teacher is also enrolled
                        ScheduleEntry studentEntry = new ScheduleEntry();
                        studentEntry.userId = en.studentId;
                        studentEntry.subjectId = proto.subjectId;
                        studentEntry.subjectName = proto.subjectName;
                        studentEntry.subjectColor = proto.subjectColor;
                        studentEntry.subjectBg = proto.subjectBg;
                        studentEntry.dayOfWeek = proto.dayOfWeek;
                        studentEntry.startTime = proto.startTime;
                        studentEntry.endTime = proto.endTime;
                        studentEntry.room = proto.room;
                        studentEntry.professor = proto.professor;
                        studentEntry.recurrence = proto.recurrence;
                        studentEntry.weekParity = proto.weekParity;
                        studentEntry.createdAt = proto.createdAt;
                        dao().insert(studentEntry);
                    }
                }

                call.resolve(result);
            } catch (Exception ex) {
                call.reject(ex.getClass().getSimpleName() + ": " + ex.getMessage());
            }
        });
    }

    @PluginMethod
    public void updateEntry(PluginCall call) {
        long id = requireLong(call, "id");
        long uid = requireLong(call, "userId");
        if (id == -1 || uid == -1) { call.reject("id and userId required"); return; }

        executor.execute(() -> {
            try {
                ScheduleEntry e = dao().findById(id);
                if (e == null || e.userId != uid) { call.reject("Not found"); return; }

                String subjectName = call.getString("subjectName");
                if (subjectName != null) e.subjectName = subjectName;
                String subjectColor = call.getString("subjectColor");
                if (subjectColor != null) e.subjectColor = subjectColor;
                String subjectBg = call.getString("subjectBg");
                if (subjectBg != null) e.subjectBg = subjectBg;
                Integer dayOfWeek = call.getInt("dayOfWeek");
                if (dayOfWeek != null) e.dayOfWeek = dayOfWeek;
                String startTime = call.getString("startTime");
                if (startTime != null) e.startTime = startTime;
                String endTime = call.getString("endTime");
                if (endTime != null) e.endTime = endTime;
                String room = call.getString("room");
                if (room != null) e.room = room;
                String professor = call.getString("professor");
                if (professor != null) e.professor = professor;
                String recurrence = call.getString("recurrence");
                if (recurrence != null) e.recurrence = recurrence;
                Integer weekParity = call.getInt("weekParity");
                if (weekParity != null) e.weekParity = weekParity;
                long newSubjectId = requireLong(call, "subjectId");
                if (newSubjectId >= 0) e.subjectId = newSubjectId;

                dao().update(e);
                call.resolve(entryJson(e));
            } catch (Exception ex) {
                call.reject(ex.getClass().getSimpleName() + ": " + ex.getMessage());
            }
        });
    }

    @PluginMethod
    public void getEntries(PluginCall call) {
        long uid = requireLong(call, "userId");
        if (uid == -1) { call.reject("userId required"); return; }

        executor.execute(() -> {
            List<ScheduleEntry> list = dao().findByUser(uid);
            JSArray arr = new JSArray();
            for (ScheduleEntry e : list) arr.put(entryJson(e));
            JSObject result = new JSObject();
            result.put("entries", arr);
            call.resolve(result);
        });
    }

    // Teacher: get all entries they created for a subject (all students)
    @PluginMethod
    public void getSubjectEntries(PluginCall call) {
        long subjectId = requireLong(call, "subjectId");
        long teacherId = requireLong(call, "teacherId");
        if (subjectId == -1 || teacherId == -1) { call.reject("subjectId and teacherId required"); return; }

        executor.execute(() -> {
            // Return teacher's own entries for this subject
            List<ScheduleEntry> list = dao().findByUserAndSubject(teacherId, subjectId);
            JSArray arr = new JSArray();
            for (ScheduleEntry e : list) arr.put(entryJson(e));
            JSObject result = new JSObject();
            result.put("entries", arr);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void deleteEntry(PluginCall call) {
        long id = requireLong(call, "id");
        long uid = requireLong(call, "userId");
        if (id == -1 || uid == -1) { call.reject("id and userId required"); return; }

        executor.execute(() -> {
            dao().delete(id, uid);
            call.resolve();
        });
    }

    private JSObject entryJson(ScheduleEntry e) {
        JSObject obj = new JSObject();
        obj.put("id", e.id);
        obj.put("userId", e.userId);
        obj.put("subjectId", e.subjectId);
        obj.put("subjectName", e.subjectName != null ? e.subjectName : "");
        obj.put("subjectColor", e.subjectColor != null ? e.subjectColor : "#7C3AED");
        obj.put("subjectBg", e.subjectBg != null ? e.subjectBg : "#EDE9FE");
        obj.put("dayOfWeek", e.dayOfWeek);
        obj.put("startTime", e.startTime);
        obj.put("endTime", e.endTime);
        obj.put("room", e.room != null ? e.room : "");
        obj.put("professor", e.professor != null ? e.professor : "");
        obj.put("recurrence", e.recurrence != null ? e.recurrence : "weekly");
        obj.put("weekParity", e.weekParity);
        obj.put("createdAt", e.createdAt);
        return obj;
    }
}
