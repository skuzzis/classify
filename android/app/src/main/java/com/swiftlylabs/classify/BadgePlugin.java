package com.swiftlylabs.classify;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.swiftlylabs.classify.db.AppDatabase;
import com.swiftlylabs.classify.db.Badge;
import com.swiftlylabs.classify.db.BadgeDao;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Badges")
public class BadgePlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private BadgeDao dao() {
        return AppDatabase.getInstance(getContext()).badgeDao();
    }

    private long requireUserId(PluginCall call) {
        try { return call.getData().getLong("userId"); } catch (Exception e) { return -1; }
    }

    /**
     * Attempt to award a badge. Returns { awarded: true, badge } if newly granted,
     * { awarded: false } if already had it (IGNORE on conflict).
     */
    @PluginMethod
    public void awardBadge(PluginCall call) {
        long uid = requireUserId(call);
        String key = call.getString("badgeKey");
        if (uid == -1 || key == null || key.isEmpty()) {
            call.reject("userId and badgeKey required");
            return;
        }
        executor.execute(() -> {
            Badge badge = new Badge();
            badge.userId = uid;
            badge.badgeKey = key;
            badge.earnedAt = System.currentTimeMillis();
            long inserted = dao().insert(badge);
            JSObject r = new JSObject();
            if (inserted > 0) {
                badge.id = inserted;
                r.put("awarded", true);
                r.put("badge", badgeJson(badge));
            } else {
                r.put("awarded", false);
            }
            call.resolve(r);
        });
    }

    @PluginMethod
    public void getBadges(PluginCall call) {
        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }
        executor.execute(() -> {
            List<Badge> list = dao().findByUser(uid);
            JSArray arr = new JSArray();
            for (Badge b : list) arr.put(badgeJson(b));
            JSObject r = new JSObject();
            r.put("badges", arr);
            call.resolve(r);
        });
    }

    private JSObject badgeJson(Badge b) {
        JSObject obj = new JSObject();
        obj.put("id", b.id);
        obj.put("userId", b.userId);
        obj.put("badgeKey", b.badgeKey);
        obj.put("earnedAt", b.earnedAt);
        return obj;
    }
}
