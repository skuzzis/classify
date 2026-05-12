package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(
    tableName = "presence_records",
    indices = {
        @Index("session_id"),
        @Index("student_id"),
        @Index(value = {"session_id", "student_id"}, unique = true)
    }
)
public class PresenceRecord {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "session_id")
    public long sessionId;

    @ColumnInfo(name = "student_id")
    public long studentId;

    @ColumnInfo(name = "student_name")
    public String studentName;

    @ColumnInfo(name = "marked_at")
    public long markedAt;
}
