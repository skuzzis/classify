package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(
    tableName = "grades",
    indices = {
        @Index("subject_id"),
        @Index("student_id"),
        @Index(value = {"subject_id", "student_id"}, unique = true)
    }
)
public class Grade {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "subject_id")
    public long subjectId;

    @ColumnInfo(name = "student_id")
    public long studentId;

    @ColumnInfo(name = "teacher_id")
    public long teacherId;

    // numeric grade 1-10
    @ColumnInfo(name = "value")
    public float value;

    // optional label e.g. "Examen final", "Colocviu"
    @ColumnInfo(name = "label", defaultValue = "")
    public String label;

    @ColumnInfo(name = "graded_at")
    public long gradedAt;
}
