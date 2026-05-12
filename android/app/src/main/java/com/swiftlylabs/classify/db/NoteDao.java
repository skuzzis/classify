package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface NoteDao {

    @Insert
    long insert(Note note);

    @Update
    void update(Note note);

    @Query("SELECT * FROM notes WHERE user_id = :userId ORDER BY updated_at DESC")
    List<Note> findByUser(long userId);

    @Query("SELECT * FROM notes WHERE id = :id LIMIT 1")
    Note findById(long id);

    @Query("DELETE FROM notes WHERE id = :id AND user_id = :userId")
    void delete(long id, long userId);

    @Query("SELECT * FROM notes ORDER BY id ASC")
    List<Note> getAll();
}
