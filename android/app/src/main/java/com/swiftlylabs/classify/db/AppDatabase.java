package com.swiftlylabs.classify.db;

import android.content.ContentValues;
import android.content.Context;

import androidx.annotation.NonNull;
import androidx.room.Database;
import androidx.room.Room;
import androidx.room.RoomDatabase;
import androidx.sqlite.db.SupportSQLiteDatabase;

import org.mindrot.jbcrypt.BCrypt;

@Database(entities = {User.class, Note.class, Recording.class, Subject.class, Material.class, Link.class, ScheduleEntry.class, FriendRequest.class, Message.class, Group.class, GroupMember.class, GroupMessage.class, Badge.class, Enrollment.class, PresenceSession.class, PresenceRecord.class, Grade.class}, version = 14, exportSchema = false)
public abstract class AppDatabase extends RoomDatabase {

    public abstract UserDao userDao();
    public abstract NoteDao noteDao();
    public abstract RecordingDao recordingDao();
    public abstract SubjectDao subjectDao();
    public abstract MaterialDao materialDao();
    public abstract LinkDao linkDao();
    public abstract ScheduleEntryDao scheduleEntryDao();
    public abstract FriendRequestDao friendRequestDao();
    public abstract MessageDao messageDao();
    public abstract GroupDao groupDao();
    public abstract GroupMemberDao groupMemberDao();
    public abstract GroupMessageDao groupMessageDao();
    public abstract BadgeDao badgeDao();
    public abstract EnrollmentDao enrollmentDao();
    public abstract PresenceSessionDao presenceSessionDao();
    public abstract PresenceRecordDao presenceRecordDao();
    public abstract GradeDao gradeDao();

    private static volatile AppDatabase INSTANCE;

    private static String generateHandle(String name, long id) {
        String[] parts = name.trim().toLowerCase().split("\\s+");
        return String.join(".", parts) + "." + id;
    }

    private static long seedUser(SupportSQLiteDatabase db, String name, String email, String password,
                                  String role, int year, int semester, long now) {
        String hash = BCrypt.hashpw(password, BCrypt.gensalt());
        ContentValues cv = new ContentValues();
        cv.put("name", name);
        cv.put("email", email);
        cv.put("password_hash", hash);
        cv.put("handle", email); // temp placeholder — overwritten below
        cv.put("role", role);
        cv.put("year", year);
        cv.put("semester", semester);
        cv.put("last_seen", now);
        cv.put("created_at", now);
        long id = db.insert("users", 0, cv);
        String handle = generateHandle(name, id);
        ContentValues hv = new ContentValues();
        hv.put("handle", handle);
        db.update("users", 0, hv, "id = ?", new String[]{String.valueOf(id)});
        return id;
    }

    private static long seedSubject(SupportSQLiteDatabase db, long teacherId, String name, String abbr,
                                     String color, String bg, int year, int semester, long now) {
        ContentValues cv = new ContentValues();
        cv.put("user_id", teacherId);
        cv.put("teacher_id", teacherId);
        cv.put("name", name);
        cv.put("abbreviation", abbr);
        cv.put("color", color);
        cv.put("bg", bg);
        cv.put("year", year);
        cv.put("semester", semester);
        cv.put("created_at", now);
        return db.insert("subjects", 0, cv);
    }

    private static void seedEnrollment(SupportSQLiteDatabase db, long subjectId, long studentId, long now) {
        ContentValues cv = new ContentValues();
        cv.put("subject_id", subjectId);
        cv.put("student_id", studentId);
        cv.put("created_at", now);
        db.insert("enrollments", 0, cv);
    }

    private static void runSeed(SupportSQLiteDatabase db) {
        long now = System.currentTimeMillis();

        long studentId = seedUser(db, "Student Unu", "studentunu@gmail.com", "123456",
                "student", 2, 2, now);
        long teacherId = seedUser(db, "Prof. Profesorescu", "profesorescu@gmail.com", "123456",
                "teacher", 0, 0, now);
        long student2Id = seedUser(db, "Student Doi", "studentdoi@gmail.com", "123456",
                "student", 2, 2, now);

        long subAlg = seedSubject(db, teacherId, "Algoritmi și Structuri de Date", "ASD",
                "#7C3AED", "#EDE9FE", 2, 2, now);
        long subNet = seedSubject(db, teacherId, "Rețele de Calculatoare", "RC",
                "#2563EB", "#EFF6FF", 2, 2, now);

        seedEnrollment(db, subAlg, studentId, now);
        seedEnrollment(db, subAlg, student2Id, now);
        seedEnrollment(db, subNet, studentId, now);
        seedEnrollment(db, subNet, student2Id, now);
    }

    private static final RoomDatabase.Callback seedCallback = new RoomDatabase.Callback() {
        @Override
        public void onCreate(@NonNull SupportSQLiteDatabase db) {
            super.onCreate(db);
            runSeed(db);
        }

        @Override
        public void onOpen(@NonNull SupportSQLiteDatabase db) {
            super.onOpen(db);
            try (android.database.Cursor c = db.query("SELECT COUNT(*) FROM users")) {
                if (c.moveToFirst() && c.getLong(0) == 0) runSeed(db);
            }
        }
    };

    public static void destroy() {
        synchronized (AppDatabase.class) {
            if (INSTANCE != null) {
                if (INSTANCE.isOpen()) INSTANCE.close();
                INSTANCE = null;
            }
        }
    }

    public static AppDatabase getInstance(Context context) {
        if (INSTANCE == null) {
            synchronized (AppDatabase.class) {
                if (INSTANCE == null) {
                    INSTANCE = Room.databaseBuilder(
                            context.getApplicationContext(),
                            AppDatabase.class,
                            "classify.db"
                    ).fallbackToDestructiveMigration().addCallback(seedCallback).build();
                }
            }
        }
        return INSTANCE;
    }
}
