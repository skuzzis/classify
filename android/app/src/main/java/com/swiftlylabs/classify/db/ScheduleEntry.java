package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "schedule_entries", indices = {@Index("user_id")})
public class ScheduleEntry {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "user_id")
    public long userId;

    @ColumnInfo(name = "subject_id")
    public long subjectId;

    @ColumnInfo(name = "subject_name")
    public String subjectName;

    @ColumnInfo(name = "subject_color")
    public String subjectColor;

    @ColumnInfo(name = "subject_bg")
    public String subjectBg;

    @ColumnInfo(name = "day_of_week")
    public int dayOfWeek; // 0=Mon, 6=Sun

    @ColumnInfo(name = "start_time")
    public String startTime; // "HH:mm"

    @ColumnInfo(name = "end_time")
    public String endTime; // "HH:mm"

    @ColumnInfo(name = "room")
    public String room;

    @ColumnInfo(name = "professor")
    public String professor;

    // "weekly" | "biweekly"
    @ColumnInfo(name = "recurrence")
    public String recurrence;

    // 0=every week, 1=odd ISO weeks, 2=even ISO weeks
    @ColumnInfo(name = "week_parity")
    public int weekParity;

    @ColumnInfo(name = "created_at")
    public long createdAt;
}
