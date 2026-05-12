package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface GroupDao {

    @Insert
    long insert(Group group);

    @Update
    void update(Group group);

    @Query("SELECT * FROM chat_groups WHERE id = :id LIMIT 1")
    Group findById(long id);

    @Query("SELECT g.* FROM chat_groups g INNER JOIN group_members m ON g.id = m.group_id WHERE m.user_id = :userId ORDER BY g.created_at DESC")
    List<Group> findForUser(long userId);
}
