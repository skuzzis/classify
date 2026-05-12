package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;

import java.util.List;

@Dao
public interface MaterialDao {

    @Insert
    long insert(Material material);

    @Query("SELECT * FROM materials WHERE user_id = :userId ORDER BY created_at DESC")
    List<Material> findByUser(long userId);

    @Query("SELECT * FROM materials WHERE user_id = :userId AND subject_id = :subjectId ORDER BY created_at DESC")
    List<Material> findBySubject(long userId, long subjectId);

    @Query("SELECT * FROM materials WHERE id = :id LIMIT 1")
    Material findById(long id);

    @Query("DELETE FROM materials WHERE id = :id AND user_id = :userId")
    void delete(long id, long userId);
}
