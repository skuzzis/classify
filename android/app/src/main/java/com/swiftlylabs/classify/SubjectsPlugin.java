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
import com.swiftlylabs.classify.db.Grade;
import com.swiftlylabs.classify.db.GradeDao;
import com.swiftlylabs.classify.db.Subject;
import com.swiftlylabs.classify.db.SubjectDao;
import com.swiftlylabs.classify.db.User;
import com.swiftlylabs.classify.db.UserDao;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Subjects")
public class SubjectsPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private SubjectDao dao() {
        return AppDatabase.getInstance(getContext()).subjectDao();
    }

    private EnrollmentDao enrollDao() {
        return AppDatabase.getInstance(getContext()).enrollmentDao();
    }

    private UserDao userDao() {
        return AppDatabase.getInstance(getContext()).userDao();
    }

    private GradeDao gradeDao() {
        return AppDatabase.getInstance(getContext()).gradeDao();
    }

    private long requireLong(PluginCall call, String key) {
        try { return call.getData().getLong(key); } catch (Exception e) { return -1; }
    }

    // ── Teacher: create subject ──────────────────────────────────────────────

    @PluginMethod
    public void createSubject(PluginCall call) {
        long teacherId = requireLong(call, "teacherId");
        if (teacherId == -1) { call.reject("teacherId required"); return; }
        String name = call.getString("name", "").trim();
        if (name.isEmpty()) { call.reject("name required"); return; }
        String abbreviation = call.getString("abbreviation", "").trim();
        String color = call.getString("color", "#7C3AED");
        String bg = call.getString("bg", "#EDE9FE");
        int year = call.getInt("year", 1);
        int semester = call.getInt("semester", 1);

        executor.execute(() -> {
            try {
                Subject s = new Subject();
                s.userId = teacherId;
                s.teacherId = teacherId;
                s.name = name;
                s.abbreviation = abbreviation.isEmpty()
                        ? name.substring(0, Math.min(3, name.length())).toUpperCase()
                        : abbreviation;
                s.color = color;
                s.bg = bg;
                s.year = year;
                s.semester = semester;
                s.createdAt = System.currentTimeMillis();
                s.id = dao().insert(s);
                call.resolve(subjectJson(s));
            } catch (Exception e) {
                call.reject(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void updateSubject(PluginCall call) {
        long id = requireLong(call, "id");
        long teacherId = requireLong(call, "teacherId");
        if (id == -1 || teacherId == -1) { call.reject("id and teacherId required"); return; }

        executor.execute(() -> {
            try {
                Subject s = dao().findById(id);
                if (s == null || s.teacherId != teacherId) { call.reject("Not found"); return; }
                String name = call.getString("name");
                if (name != null && !name.trim().isEmpty()) s.name = name.trim();
                String abbreviation = call.getString("abbreviation");
                if (abbreviation != null) s.abbreviation = abbreviation.trim();
                String color = call.getString("color");
                if (color != null) s.color = color;
                String bg = call.getString("bg");
                if (bg != null) s.bg = bg;
                Integer year = call.getInt("year");
                if (year != null) s.year = year;
                Integer semester = call.getInt("semester");
                if (semester != null) s.semester = semester;
                dao().update(s);
                call.resolve(subjectJson(s));
            } catch (Exception e) {
                call.reject(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        });
    }

    // ── Teacher: get own subjects ────────────────────────────────────────────

    @PluginMethod
    public void getTeacherSubjects(PluginCall call) {
        long teacherId = requireLong(call, "teacherId");
        if (teacherId == -1) { call.reject("teacherId required"); return; }

        executor.execute(() -> {
            List<Subject> list = dao().findByTeacher(teacherId);
            JSArray arr = new JSArray();
            for (Subject s : list) arr.put(subjectJson(s));
            JSObject result = new JSObject();
            result.put("subjects", arr);
            call.resolve(result);
        });
    }

    // ── Student: browse available subjects for year+semester ─────────────────

    @PluginMethod
    public void getAvailableSubjects(PluginCall call) {
        int year = call.getInt("year", 1);
        int semester = call.getInt("semester", 1);
        long studentId = requireLong(call, "studentId");

        executor.execute(() -> {
            List<Subject> list = dao().findByYearSemester(year, semester);
            JSArray arr = new JSArray();
            for (Subject s : list) {
                JSObject obj = subjectJson(s);
                // attach enrolled flag
                boolean enrolled = studentId > 0
                        && enrollDao().findBySubjectAndStudent(s.id, studentId) != null;
                obj.put("enrolled", enrolled);
                arr.put(obj);
            }
            JSObject result = new JSObject();
            result.put("subjects", arr);
            call.resolve(result);
        });
    }

    // ── Student: get enrolled subjects ───────────────────────────────────────

    @PluginMethod
    public void getSubjects(PluginCall call) {
        long studentId = requireLong(call, "userId");
        if (studentId == -1) { call.reject("userId required"); return; }

        executor.execute(() -> {
            List<Enrollment> enrollments = enrollDao().findByStudent(studentId);
            JSArray arr = new JSArray();
            for (Enrollment e : enrollments) {
                Subject s = dao().findById(e.subjectId);
                if (s != null) {
                    JSObject obj = subjectJson(s);
                    obj.put("enrolled", true);
                    arr.put(obj);
                }
            }
            JSObject result = new JSObject();
            result.put("subjects", arr);
            call.resolve(result);
        });
    }

    // ── Enrollment ───────────────────────────────────────────────────────────

    @PluginMethod
    public void enrollSubject(PluginCall call) {
        long subjectId = requireLong(call, "subjectId");
        long studentId = requireLong(call, "studentId");
        if (subjectId == -1 || studentId == -1) { call.reject("subjectId and studentId required"); return; }

        executor.execute(() -> {
            try {
                Enrollment en = new Enrollment();
                en.subjectId = subjectId;
                en.studentId = studentId;
                en.createdAt = System.currentTimeMillis();
                enrollDao().insert(en);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void unenrollSubject(PluginCall call) {
        long subjectId = requireLong(call, "subjectId");
        long studentId = requireLong(call, "studentId");
        if (subjectId == -1 || studentId == -1) { call.reject("subjectId and studentId required"); return; }

        executor.execute(() -> {
            enrollDao().delete(subjectId, studentId);
            call.resolve();
        });
    }

    // ── Teacher: get enrolled students ───────────────────────────────────────

    @PluginMethod
    public void getSubjectStudents(PluginCall call) {
        long subjectId = requireLong(call, "subjectId");
        if (subjectId == -1) { call.reject("subjectId required"); return; }

        executor.execute(() -> {
            List<Enrollment> enrollments = enrollDao().findBySubject(subjectId);
            List<Long> ids = new ArrayList<>();
            for (Enrollment e : enrollments) ids.add(e.studentId);
            JSArray arr = new JSArray();
            if (!ids.isEmpty()) {
                List<User> users = userDao().findByIds(ids);
                for (User u : users) arr.put(studentJson(u));
            }
            JSObject result = new JSObject();
            result.put("students", arr);
            call.resolve(result);
        });
    }

    // ── Grades ───────────────────────────────────────────────────────────────

    // grades = [{studentId, value, label}]
    @PluginMethod
    public void setGrades(PluginCall call) {
        long subjectId = requireLong(call, "subjectId");
        long teacherId = requireLong(call, "teacherId");
        if (subjectId == -1 || teacherId == -1) { call.reject("subjectId and teacherId required"); return; }
        JSArray grades = call.getArray("grades");
        if (grades == null) { call.reject("grades required"); return; }

        executor.execute(() -> {
            try {
                long now = System.currentTimeMillis();
                JSArray out = new JSArray();
                for (int i = 0; i < grades.length(); i++) {
                    org.json.JSONObject entry = grades.getJSONObject(i);
                    long studentId = entry.getLong("studentId");
                    float value = (float) entry.getDouble("value");
                    String label = entry.optString("label", "");

                    Grade g = new Grade();
                    g.subjectId = subjectId;
                    g.studentId = studentId;
                    g.teacherId = teacherId;
                    g.value = value;
                    g.label = label;
                    g.gradedAt = now;
                    gradeDao().insert(g);

                    JSObject obj = gradeJson(g);
                    out.put(obj);
                }
                JSObject result = new JSObject();
                result.put("grades", out);
                call.resolve(result);
            } catch (Exception e) {
                call.reject(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void getGrades(PluginCall call) {
        long subjectId = requireLong(call, "subjectId");
        if (subjectId == -1) { call.reject("subjectId required"); return; }

        executor.execute(() -> {
            List<Grade> list = gradeDao().findBySubject(subjectId);
            JSArray arr = new JSArray();
            for (Grade g : list) arr.put(gradeJson(g));
            JSObject result = new JSObject();
            result.put("grades", arr);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void getStudentGrades(PluginCall call) {
        long studentId = requireLong(call, "studentId");
        if (studentId == -1) { call.reject("studentId required"); return; }

        executor.execute(() -> {
            List<Grade> list = gradeDao().findByStudent(studentId);
            JSArray arr = new JSArray();
            for (Grade g : list) arr.put(gradeJson(g));
            JSObject result = new JSObject();
            result.put("grades", arr);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void deleteGrade(PluginCall call) {
        long subjectId = requireLong(call, "subjectId");
        long studentId = requireLong(call, "studentId");
        long teacherId = requireLong(call, "teacherId");
        if (subjectId == -1 || studentId == -1 || teacherId == -1) { call.reject("subjectId, studentId, teacherId required"); return; }

        executor.execute(() -> {
            gradeDao().delete(subjectId, studentId);
            call.resolve();
        });
    }

    // ── Delete (teacher only) ────────────────────────────────────────────────

    @PluginMethod
    public void deleteSubject(PluginCall call) {
        long id = requireLong(call, "id");
        long teacherId = requireLong(call, "teacherId");
        if (id == -1 || teacherId == -1) { call.reject("id and teacherId required"); return; }

        executor.execute(() -> {
            enrollDao().deleteAllForSubject(id);
            gradeDao().deleteAllForSubject(id);
            dao().delete(id, teacherId);
            call.resolve();
        });
    }

    // ── JSON helpers ─────────────────────────────────────────────────────────

    private JSObject subjectJson(Subject s) {
        JSObject obj = new JSObject();
        obj.put("id", s.id);
        obj.put("userId", s.userId);
        obj.put("teacherId", s.teacherId);
        obj.put("name", s.name);
        obj.put("abbreviation", s.abbreviation);
        obj.put("color", s.color);
        obj.put("bg", s.bg);
        obj.put("year", s.year);
        obj.put("semester", s.semester);
        obj.put("createdAt", s.createdAt);
        return obj;
    }

    private JSObject gradeJson(Grade g) {
        JSObject obj = new JSObject();
        obj.put("id", g.id);
        obj.put("subjectId", g.subjectId);
        obj.put("studentId", g.studentId);
        obj.put("teacherId", g.teacherId);
        obj.put("value", g.value);
        obj.put("label", g.label != null ? g.label : "");
        obj.put("gradedAt", g.gradedAt);
        return obj;
    }

    private JSObject studentJson(User u) {
        JSObject obj = new JSObject();
        obj.put("id", u.id);
        obj.put("name", u.name);
        obj.put("handle", u.handle != null ? u.handle : "");
        obj.put("year", u.year);
        obj.put("semester", u.semester);
        return obj;
    }
}
