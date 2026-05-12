package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(
    tableName = "notes",
    indices = {@Index("user_id")}
)
public class Note {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "user_id")
    public long userId;

    @ColumnInfo(name = "title")
    public String title;

    @ColumnInfo(name = "subject")
    public String subject;

    @ColumnInfo(name = "subject_color")
    public String subjectColor;

    @ColumnInfo(name = "subject_bg")
    public String subjectBg;

    @ColumnInfo(name = "tags")
    public String tags; // JSON array string

    @ColumnInfo(name = "bookmarked")
    public boolean bookmarked;

    @ColumnInfo(name = "strokes_json")
    public String strokesJson; // full stroke path data as JSON

    @ColumnInfo(name = "created_at")
    public long createdAt;

    @ColumnInfo(name = "updated_at")
    public long updatedAt;

    @ColumnInfo(name = "virtual_height")
    public int virtualHeight;
}
