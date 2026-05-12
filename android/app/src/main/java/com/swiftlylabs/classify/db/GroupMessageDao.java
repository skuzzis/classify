package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;

import java.util.List;

@Dao
public interface GroupMessageDao {

    @Insert
    long insert(GroupMessage message);

    @Query("SELECT * FROM group_messages WHERE group_id = :groupId ORDER BY created_at ASC")
    List<GroupMessage> findByGroup(long groupId);

    @Query("SELECT * FROM group_messages WHERE group_id = :groupId ORDER BY created_at DESC LIMIT 1")
    GroupMessage findLatest(long groupId);
}
