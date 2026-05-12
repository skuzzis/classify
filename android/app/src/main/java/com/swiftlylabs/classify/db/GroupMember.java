package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "group_members",
        indices = {@Index("group_id"), @Index("user_id"),
                   @Index(value = {"group_id", "user_id"}, unique = true)})
public class GroupMember {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "group_id")
    public long groupId;

    @ColumnInfo(name = "user_id")
    public long userId;

    @ColumnInfo(name = "joined_at")
    public long joinedAt;
}
