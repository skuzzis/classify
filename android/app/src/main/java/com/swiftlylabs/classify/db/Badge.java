package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "badges",
        indices = {@Index(value = {"user_id", "badge_key"}, unique = true)})
public class Badge {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "user_id")
    public long userId;

    // unique key: "first_material" | "first_note" | "first_recording" | "first_friend" | "first_group"
    @ColumnInfo(name = "badge_key")
    public String badgeKey;

    @ColumnInfo(name = "earned_at")
    public long earnedAt;
}
