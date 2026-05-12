package com.swiftlylabs.classify.db;

import androidx.room.ColumnInfo;
import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

@Entity(tableName = "users", indices = {@Index(value = "email", unique = true), @Index(value = "handle", unique = true)})
public class User {

    @PrimaryKey(autoGenerate = true)
    public long id;

    @ColumnInfo(name = "name")
    public String name;

    @ColumnInfo(name = "email")
    public String email;

    @ColumnInfo(name = "password_hash")
    public String passwordHash;

    @ColumnInfo(name = "handle")
    public String handle;

    // "student" | "teacher"
    @ColumnInfo(name = "role", defaultValue = "student")
    public String role;

    // 1–6 for students, ignored for teachers
    @ColumnInfo(name = "year", defaultValue = "1")
    public int year;

    // 1 or 2, ignored for teachers
    @ColumnInfo(name = "semester", defaultValue = "1")
    public int semester;

    @ColumnInfo(name = "last_seen")
    public long lastSeen;

    @ColumnInfo(name = "created_at")
    public long createdAt;
}
