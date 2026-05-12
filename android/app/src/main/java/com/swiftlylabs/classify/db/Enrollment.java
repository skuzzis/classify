package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(
    tableName = "enrollments",
    indices = {
        @Index("subject_id"),
        @Index("student_id"),
        @Index(value = {"subject_id", "student_id"}, unique = true)
    }
)
public class Enrollment {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "subject_id")
    public long subjectId;

    @ColumnInfo(name = "student_id")
    public long studentId;

    @ColumnInfo(name = "created_at")
    public long createdAt;
}
