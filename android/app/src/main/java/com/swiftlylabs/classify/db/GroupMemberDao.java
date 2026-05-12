package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;

import java.util.List;

@Dao
public interface GroupMemberDao {

    @Insert
    long insert(GroupMember member);

    @Query("SELECT * FROM group_members WHERE group_id = :groupId")
    List<GroupMember> findByGroup(long groupId);

    @Query("SELECT * FROM group_members WHERE group_id = :groupId AND user_id = :userId LIMIT 1")
    GroupMember findMembership(long groupId, long userId);

    @Query("DELETE FROM group_members WHERE group_id = :groupId AND user_id = :userId")
    void remove(long groupId, long userId);
}
