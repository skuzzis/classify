package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface PresenceSessionDao {

    @Insert
    long insert(PresenceSession session);

    @Update
    void update(PresenceSession session);

    @Query("SELECT * FROM presence_sessions WHERE id = :id LIMIT 1")
    PresenceSession findById(long id);

    @Query("SELECT * FROM presence_sessions WHERE teacher_id = :teacherId ORDER BY started_at DESC")
    List<PresenceSession> findByTeacher(long teacherId);

    @Query("SELECT * FROM presence_sessions WHERE subject_id = :subjectId AND ended_at = 0 LIMIT 1")
    PresenceSession findActiveBySubject(long subjectId);

    @Query("SELECT * FROM presence_sessions WHERE secret = :secret LIMIT 1")
    PresenceSession findBySecret(String secret);

    @Query("UPDATE presence_sessions SET ended_at = :ts WHERE id = :id")
    void endSession(long id, long ts);
}
