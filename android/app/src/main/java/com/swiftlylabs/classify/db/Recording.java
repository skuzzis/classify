package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "recordings", indices = {@Index("user_id")})
public class Recording {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "user_id")
    public long userId;

    @ColumnInfo(name = "title")
    public String title;

    @ColumnInfo(name = "subject")
    public String subject;

    @ColumnInfo(name = "file_path")
    public String filePath;

    @ColumnInfo(name = "duration_ms")
    public long durationMs;

    @ColumnInfo(name = "created_at")
    public long createdAt;
}
