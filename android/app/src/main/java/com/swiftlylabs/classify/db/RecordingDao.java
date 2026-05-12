package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;

import java.util.List;

@Dao
public interface RecordingDao {

    @Insert
    long insert(Recording recording);

    @Query("SELECT * FROM recordings WHERE user_id = :userId ORDER BY created_at DESC")
    List<Recording> findByUser(long userId);

    @Query("SELECT * FROM recordings WHERE id = :id LIMIT 1")
    Recording findById(long id);

    @Query("DELETE FROM recordings WHERE id = :id AND user_id = :userId")
    void delete(long id, long userId);
}
