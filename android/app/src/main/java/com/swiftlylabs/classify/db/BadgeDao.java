package com.swiftlylabs.classify.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;

import java.util.List;

@Dao
public interface BadgeDao {

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    long insert(Badge badge);

    @Query("SELECT * FROM badges WHERE user_id = :userId ORDER BY earned_at ASC")
    List<Badge> findByUser(long userId);

    @Query("SELECT * FROM badges WHERE user_id = :userId AND badge_key = :key LIMIT 1")
    Badge findByKey(long userId, String key);
}
