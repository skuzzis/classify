package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;

import java.util.List;

@Dao
public interface PresenceRecordDao {

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    long insert(PresenceRecord record);

    @Query("SELECT * FROM presence_records WHERE session_id = :sessionId ORDER BY marked_at ASC")
    List<PresenceRecord> findBySession(long sessionId);

    @Query("SELECT * FROM presence_records WHERE session_id = :sessionId AND student_id = :studentId LIMIT 1")
    PresenceRecord findBySessionAndStudent(long sessionId, long studentId);

    @Query("SELECT COUNT(*) FROM presence_records WHERE session_id = :sessionId")
    int countBySession(long sessionId);
}
