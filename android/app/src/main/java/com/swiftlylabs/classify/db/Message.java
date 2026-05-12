package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "messages", indices = {@Index("from_user_id"), @Index("to_user_id")})
public class Message {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "from_user_id")
    public long fromUserId;

    @ColumnInfo(name = "to_user_id")
    public long toUserId;

    // "text" | "image" | "audio" | "note" | "recording" | "material" | "schedule"
    @ColumnInfo(name = "type")
    public String type;

    // text content or JSON for shared items
    @ColumnInfo(name = "content")
    public String content;

    // file path for image/audio messages
    @ColumnInfo(name = "file_path")
    public String filePath;

    @ColumnInfo(name = "created_at")
    public long createdAt;

    @ColumnInfo(name = "read_at")
    public long readAt; // 0 = unread
}
