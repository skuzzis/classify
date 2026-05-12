package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "chat_groups", indices = {@Index("created_by")})
public class Group {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "name")
    public String name;

    @ColumnInfo(name = "created_by")
    public long createdBy;

    @ColumnInfo(name = "created_at")
    public long createdAt;
}
