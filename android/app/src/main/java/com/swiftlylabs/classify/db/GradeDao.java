package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;

import java.util.List;

@Dao
public interface GradeDao {

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    long insert(Grade grade);

    @Query("SELECT * FROM grades WHERE subject_id = :subjectId AND student_id = :studentId LIMIT 1")
    Grade findBySubjectAndStudent(long subjectId, long studentId);

    @Query("SELECT * FROM grades WHERE subject_id = :subjectId ORDER BY graded_at DESC")
    List<Grade> findBySubject(long subjectId);

    @Query("SELECT * FROM grades WHERE student_id = :studentId ORDER BY graded_at DESC")
    List<Grade> findByStudent(long studentId);

    @Query("DELETE FROM grades WHERE subject_id = :subjectId AND student_id = :studentId")
    void delete(long subjectId, long studentId);

    @Query("DELETE FROM grades WHERE subject_id = :subjectId")
    void deleteAllForSubject(long subjectId);
}
