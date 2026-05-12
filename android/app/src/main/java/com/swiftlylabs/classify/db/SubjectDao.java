package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface SubjectDao {

    @Insert
    long insert(Subject subject);

    @Update
    void update(Subject subject);

    // teacher's own subjects
    @Query("SELECT * FROM subjects WHERE teacher_id = :teacherId ORDER BY name ASC")
    List<Subject> findByTeacher(long teacherId);

    // legacy: all subjects owned by userId (used for student-enrolled subjects via join)
    @Query("SELECT * FROM subjects WHERE user_id = :userId ORDER BY name ASC")
    List<Subject> findByUser(long userId);

    // all subjects (for student browsing), filtered by year+semester
    @Query("SELECT * FROM subjects WHERE year = :year AND semester = :semester ORDER BY name ASC")
    List<Subject> findByYearSemester(int year, int semester);

    // all subjects regardless of year/semester
    @Query("SELECT * FROM subjects ORDER BY name ASC")
    List<Subject> getAll();

    @Query("SELECT * FROM subjects WHERE id = :id LIMIT 1")
    Subject findById(long id);

    @Query("DELETE FROM subjects WHERE id = :id AND teacher_id = :teacherId")
    void delete(long id, long teacherId);
}
