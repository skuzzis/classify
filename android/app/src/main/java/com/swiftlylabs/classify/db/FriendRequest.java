package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "friend_requests", indices = {@Index("from_user_id"), @Index("to_user_id")})
public class FriendRequest {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "from_user_id")
    public long fromUserId;

    @ColumnInfo(name = "to_user_id")
    public long toUserId;

    // "pending" | "accepted" | "declined"
    @ColumnInfo(name = "status")
    public String status;

    @ColumnInfo(name = "created_at")
    public long createdAt;
}
