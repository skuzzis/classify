package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "subjects", indices = {@Index("teacher_id"), @Index("user_id")})
public class Subject {

    @PrimaryKey(autoGenerate = true)
    public long id;

    // kept for backward compat (same as teacher_id for teacher-owned subjects)
    @ColumnInfo(name = "user_id")
    public long userId;

    // the teacher who owns/created this subject
    @ColumnInfo(name = "teacher_id", defaultValue = "0")
    public long teacherId;

    @ColumnInfo(name = "name")
    public String name;

    @ColumnInfo(name = "abbreviation")
    public String abbreviation;

    @ColumnInfo(name = "color")
    public String color;

    @ColumnInfo(name = "bg")
    public String bg;

    // academic year (1-6)
    @ColumnInfo(name = "year", defaultValue = "1")
    public int year;

    // 1 or 2
    @ColumnInfo(name = "semester", defaultValue = "1")
    public int semester;

    @ColumnInfo(name = "created_at")
    public long createdAt;
}
