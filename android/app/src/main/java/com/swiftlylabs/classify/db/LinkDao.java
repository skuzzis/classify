package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;

import java.util.List;

@Dao
public interface LinkDao {

    @Insert
    long insert(Link link);

    @Query("SELECT * FROM links WHERE user_id = :userId ORDER BY created_at DESC")
    List<Link> findByUser(long userId);

    @Query("SELECT * FROM links WHERE user_id = :userId AND subject_id = :subjectId ORDER BY created_at DESC")
    List<Link> findBySubject(long userId, long subjectId);

    @Query("SELECT * FROM links WHERE id = :id LIMIT 1")
    Link findById(long id);

    @Query("DELETE FROM links WHERE id = :id AND user_id = :userId")
    void delete(long id, long userId);
}
