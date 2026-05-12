package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "group_messages",
        indices = {@Index("group_id"), @Index("from_user_id")})
public class GroupMessage {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "group_id")
    public long groupId;

    @ColumnInfo(name = "from_user_id")
    public long fromUserId;

    // "text" | "audio" | "recording" | "note" | "material"
    @ColumnInfo(name = "type")
    public String type;

    // text body or JSON ref for shared items {"refType":"note","refId":5,"title":"..."}
    @ColumnInfo(name = "content")
    public String content;

    // base64 data URI or file path for audio blobs
    @ColumnInfo(name = "file_path")
    public String filePath;

    @ColumnInfo(name = "created_at")
    public long createdAt;
}
