package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;

import java.util.List;

@Dao
public interface EnrollmentDao {

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    long insert(Enrollment enrollment);

    @Query("SELECT * FROM enrollments WHERE student_id = :studentId ORDER BY created_at DESC")
    List<Enrollment> findByStudent(long studentId);

    @Query("SELECT * FROM enrollments WHERE subject_id = :subjectId ORDER BY created_at ASC")
    List<Enrollment> findBySubject(long subjectId);

    @Query("SELECT * FROM enrollments WHERE subject_id = :subjectId AND student_id = :studentId LIMIT 1")
    Enrollment findBySubjectAndStudent(long subjectId, long studentId);

    @Query("DELETE FROM enrollments WHERE subject_id = :subjectId AND student_id = :studentId")
    void delete(long subjectId, long studentId);

    @Query("DELETE FROM enrollments WHERE subject_id = :subjectId")
    void deleteAllForSubject(long subjectId);
}
