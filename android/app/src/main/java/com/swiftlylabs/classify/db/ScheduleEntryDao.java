package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface ScheduleEntryDao {

    @Insert
    long insert(ScheduleEntry entry);

    @Update
    void update(ScheduleEntry entry);

    @Query("SELECT * FROM schedule_entries WHERE user_id = :userId ORDER BY day_of_week ASC, start_time ASC")
    List<ScheduleEntry> findByUser(long userId);

    @Query("SELECT * FROM schedule_entries WHERE user_id = :userId AND day_of_week = :day ORDER BY start_time ASC")
    List<ScheduleEntry> findByDay(long userId, int day);

    @Query("SELECT * FROM schedule_entries WHERE id = :id LIMIT 1")
    ScheduleEntry findById(long id);

    @Query("SELECT * FROM schedule_entries WHERE user_id = :userId AND subject_id = :subjectId ORDER BY day_of_week ASC, start_time ASC")
    List<ScheduleEntry> findByUserAndSubject(long userId, long subjectId);

    @Query("DELETE FROM schedule_entries WHERE id = :id AND user_id = :userId")
    void delete(long id, long userId);
}
