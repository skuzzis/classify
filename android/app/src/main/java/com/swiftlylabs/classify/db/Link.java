package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "links", indices = {@Index("user_id")})
public class Link {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "user_id")
    public long userId;

    @ColumnInfo(name = "title")
    public String title;

    @ColumnInfo(name = "url")
    public String url;

    @ColumnInfo(name = "description")
    public String description;

    @ColumnInfo(name = "subject_id")
    public long subjectId;

    @ColumnInfo(name = "created_at")
    public long createdAt;
}
