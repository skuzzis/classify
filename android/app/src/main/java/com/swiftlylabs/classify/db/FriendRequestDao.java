package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;
import androidx.room.Update;

import java.util.List;

@Dao
public interface FriendRequestDao {

    @Insert
    long insert(FriendRequest req);

    @Update
    void update(FriendRequest req);

    @Query("SELECT * FROM friend_requests WHERE id = :id LIMIT 1")
    FriendRequest findById(long id);

    @Query("SELECT * FROM friend_requests WHERE from_user_id = :userId OR to_user_id = :userId")
    List<FriendRequest> findByUser(long userId);

    @Query("SELECT * FROM friend_requests WHERE to_user_id = :userId AND status = 'pending'")
    List<FriendRequest> findPendingForUser(long userId);

    @Query("SELECT * FROM friend_requests WHERE ((from_user_id = :a AND to_user_id = :b) OR (from_user_id = :b AND to_user_id = :a)) LIMIT 1")
    FriendRequest findBetween(long a, long b);

    @Query("SELECT * FROM friend_requests WHERE (from_user_id = :userId OR to_user_id = :userId) AND status = 'accepted'")
    List<FriendRequest> findAccepted(long userId);

    @Query("DELETE FROM friend_requests WHERE id = :id")
    void delete(long id);
}
