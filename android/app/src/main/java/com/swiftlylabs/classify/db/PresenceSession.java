package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "presence_sessions", indices = {@Index("teacher_id"), @Index("subject_id")})
public class PresenceSession {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "teacher_id")
    public long teacherId;

    @ColumnInfo(name = "subject_id")
    public long subjectId;

    @ColumnInfo(name = "subject_name")
    public String subjectName;

    // label for this session e.g. "Curs 3"
    @ColumnInfo(name = "label")
    public String label;

    // secret used to generate time-based tokens
    @ColumnInfo(name = "secret")
    public String secret;

    @ColumnInfo(name = "started_at")
    public long startedAt;

    // 0 = still active
    @ColumnInfo(name = "ended_at")
    public long endedAt;
}
