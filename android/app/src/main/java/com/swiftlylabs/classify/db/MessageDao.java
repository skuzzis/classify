package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface MessageDao {

    @Insert
    long insert(Message message);

    @Update
    void update(Message message);

    @Query("SELECT * FROM messages WHERE (from_user_id = :a AND to_user_id = :b) OR (from_user_id = :b AND to_user_id = :a) ORDER BY created_at ASC")
    List<Message> findConversation(long a, long b);

    @Query("SELECT * FROM messages WHERE to_user_id = :userId AND read_at = 0")
    List<Message> findUnread(long userId);

    @Query("UPDATE messages SET read_at = :now WHERE from_user_id = :fromId AND to_user_id = :toId AND read_at = 0")
    void markRead(long fromId, long toId, long now);

    @Query("DELETE FROM messages WHERE id = :id")
    void delete(long id);
}
