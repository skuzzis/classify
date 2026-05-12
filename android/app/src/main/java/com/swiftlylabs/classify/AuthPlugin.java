package com.swiftlylabs.classify;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.swiftlylabs.classify.db.AppDatabase;
import com.swiftlylabs.classify.db.User;
import com.swiftlylabs.classify.db.UserDao;

import org.mindrot.jbcrypt.BCrypt;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Auth")
public class AuthPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private UserDao dao() {
        return AppDatabase.getInstance(getContext()).userDao();
    }

    private String generateHandle(String name, long id) {
        String[] parts = name.trim().toLowerCase().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (sb.length() > 0) sb.append(".");
            sb.append(p);
        }
        sb.append(".").append(id);
        return sb.toString();
    }

    @PluginMethod
    public void register(PluginCall call) {
        String name = call.getString("name");
        String email = call.getString("email");
        String password = call.getString("password");
        String role = call.getString("role", "student");
        int year = call.getInt("year", 1);
        int semester = call.getInt("semester", 1);

        if (name == null || email == null || password == null) {
            call.reject("name, email and password are required");
            return;
        }
        if (password.length() < 6) {
            call.reject("Password must be at least 6 characters");
            return;
        }
        if (!"student".equals(role) && !"teacher".equals(role)) {
            call.reject("role must be student or teacher");
            return;
        }

        executor.execute(() -> {
            if (dao().findByEmail(email) != null) {
                call.reject("Email already in use");
                return;
            }
            User user = new User();
            user.name = name;
            user.email = email;
            user.passwordHash = BCrypt.hashpw(password, BCrypt.gensalt());
            user.role = role;
            user.year = "teacher".equals(role) ? 0 : year;
            user.semester = "teacher".equals(role) ? 0 : semester;
            user.lastSeen = System.currentTimeMillis();
            user.createdAt = System.currentTimeMillis();
            user.id = dao().insert(user);
            user.handle = generateHandle(name, user.id);
            dao().update(user);
            call.resolve(userJson(user));
        });
    }

    @PluginMethod
    public void login(PluginCall call) {
        String email = call.getString("email");
        String password = call.getString("password");

        if (email == null || password == null) {
            call.reject("email and password are required");
            return;
        }

        executor.execute(() -> {
            User user = dao().findByEmail(email);
            if (user == null || !BCrypt.checkpw(password, user.passwordHash)) {
                call.reject("Invalid credentials");
                return;
            }
            long now = System.currentTimeMillis();
            dao().updateLastSeen(user.id, now);
            user.lastSeen = now;
            call.resolve(userJson(user));
        });
    }

    @PluginMethod
    public void getUser(PluginCall call) {
        long id;
        try {
            id = call.getData().getLong("id");
        } catch (Exception e) {
            call.reject("id is required");
            return;
        }
        executor.execute(() -> {
            User user = dao().findById(id);
            if (user == null) {
                call.reject("User not found");
                return;
            }
            call.resolve(userJson(user));
        });
    }

    @PluginMethod
    public void updateProfile(PluginCall call) {
        long id;
        try {
            id = call.getData().getLong("id");
        } catch (Exception e) {
            call.reject("id is required");
            return;
        }
        executor.execute(() -> {
            User user = dao().findById(id);
            if (user == null) { call.reject("User not found"); return; }
            String name = call.getString("name");
            if (name != null && !name.trim().isEmpty()) user.name = name.trim();
            Integer year = call.getInt("year");
            if (year != null) user.year = year;
            Integer semester = call.getInt("semester");
            if (semester != null) user.semester = semester;
            dao().update(user);
            call.resolve(userJson(user));
        });
    }

    JSObject userJson(User user) {
        JSObject obj = new JSObject();
        obj.put("id", user.id);
        obj.put("name", user.name);
        obj.put("email", user.email);
        obj.put("handle", user.handle != null ? user.handle : "");
        obj.put("role", user.role != null ? user.role : "student");
        obj.put("year", user.year);
        obj.put("semester", user.semester);
        obj.put("lastSeen", user.lastSeen);
        obj.put("createdAt", user.createdAt);
        return obj;
    }
}
