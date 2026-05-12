package com.swiftlylabs.classify;

import android.content.Context;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.swiftlylabs.classify.db.AppDatabase;
import com.swiftlylabs.classify.db.User;
import com.swiftlylabs.classify.db.UserDao;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Debug")
public class DebugPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void deleteDatabase(PluginCall call) {
        executor.execute(() -> {
            Context ctx = getContext();
            AppDatabase.destroy();
            ctx.deleteDatabase("classify.db");
            call.resolve();
        });
    }

    @PluginMethod
    public void listUsers(PluginCall call) {
        executor.execute(() -> {
            List<User> users = AppDatabase.getInstance(getContext()).userDao().getAll();
            JSArray arr = new JSArray();
            for (User u : users) {
                JSObject obj = new JSObject();
                obj.put("id", u.id);
                obj.put("name", u.name);
                obj.put("email", u.email);
                obj.put("handle", u.handle != null ? u.handle : "");
                obj.put("lastSeen", u.lastSeen);
                arr.put(obj);
            }
            JSObject ret = new JSObject();
            ret.put("users", arr);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void switchAccount(PluginCall call) {
        long id;
        try {
            id = call.getData().getLong("id");
        } catch (Exception e) {
            call.reject("id is required");
            return;
        }
        executor.execute(() -> {
            UserDao dao = AppDatabase.getInstance(getContext()).userDao();
            User user = dao.findById(id);
            if (user == null) {
                call.reject("User not found");
                return;
            }
            long now = System.currentTimeMillis();
            dao.updateLastSeen(user.id, now);
            user.lastSeen = now;
            JSObject obj = new JSObject();
            obj.put("id", user.id);
            obj.put("name", user.name);
            obj.put("email", user.email);
            obj.put("handle", user.handle != null ? user.handle : "");
            obj.put("lastSeen", user.lastSeen);
            obj.put("createdAt", user.createdAt);
            call.resolve(obj);
        });
    }

    @PluginMethod
    public void getDatabaseInfo(PluginCall call) {
        executor.execute(() -> {
            AppDatabase db = AppDatabase.getInstance(getContext());
            int userCount = db.userDao().getAll().size();
            int noteCount = db.noteDao().getAll().size();
            int subjectCount = db.subjectDao().getAll().size();
            JSObject ret = new JSObject();
            ret.put("userCount", userCount);
            ret.put("noteCount", noteCount);
            ret.put("subjectCount", subjectCount);
            ret.put("dbName", "classify.db");
            ret.put("dbVersion", 9);
            call.resolve(ret);
        });
    }
}
