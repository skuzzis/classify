package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface UserDao {

    @Insert
    long insert(User user);

    @Update
    void update(User user);

    @Query("SELECT * FROM users WHERE email = :email LIMIT 1")
    User findByEmail(String email);

    @Query("SELECT * FROM users WHERE id = :id LIMIT 1")
    User findById(long id);

    @Query("SELECT * FROM users WHERE handle = :handle LIMIT 1")
    User findByHandle(String handle);

    @Query("SELECT * FROM users WHERE id IN (:ids)")
    List<User> findByIds(List<Long> ids);

    @Query("UPDATE users SET last_seen = :ts WHERE id = :id")
    void updateLastSeen(long id, long ts);

    @Query("UPDATE users SET year = :year, semester = :semester WHERE id = :id")
    void updateYearSemester(long id, int year, int semester);

    @Query("SELECT * FROM users ORDER BY id ASC")
    List<User> getAll();
}
