package com.swiftlylabs.classify;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.swiftlylabs.classify.db.AppDatabase;
import com.swiftlylabs.classify.db.FriendRequest;
import com.swiftlylabs.classify.db.FriendRequestDao;
import com.swiftlylabs.classify.db.Group;
import com.swiftlylabs.classify.db.GroupDao;
import com.swiftlylabs.classify.db.GroupMember;
import com.swiftlylabs.classify.db.GroupMemberDao;
import com.swiftlylabs.classify.db.GroupMessage;
import com.swiftlylabs.classify.db.GroupMessageDao;
import com.swiftlylabs.classify.db.Message;
import com.swiftlylabs.classify.db.MessageDao;
import com.swiftlylabs.classify.db.User;
import com.swiftlylabs.classify.db.UserDao;

import org.json.JSONArray;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Friends")
public class FriendsPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private UserDao userDao() { return AppDatabase.getInstance(getContext()).userDao(); }
    private FriendRequestDao frDao() { return AppDatabase.getInstance(getContext()).friendRequestDao(); }
    private MessageDao msgDao() { return AppDatabase.getInstance(getContext()).messageDao(); }
    private GroupDao groupDao() { return AppDatabase.getInstance(getContext()).groupDao(); }
    private GroupMemberDao memberDao() { return AppDatabase.getInstance(getContext()).groupMemberDao(); }
    private GroupMessageDao gmDao() { return AppDatabase.getInstance(getContext()).groupMessageDao(); }

    private long requireUserId(PluginCall call) {
        try { return call.getData().getLong("userId"); } catch (Exception e) { return -1; }
    }

    // ── Friends ──────────────────────────────────────────────────────────────

    @PluginMethod
    public void getUserByHandle(PluginCall call) {
        String handle = call.getString("handle");
        if (handle == null || handle.isEmpty()) { call.reject("handle required"); return; }
        executor.execute(() -> {
            User u = userDao().findByHandle(handle.trim().toLowerCase());
            if (u == null) { call.reject("User not found"); return; }
            JSObject r = new JSObject();
            r.put("user", userJson(u));
            call.resolve(r);
        });
    }

    @PluginMethod
    public void sendFriendRequest(PluginCall call) {
        long from = requireUserId(call);
        long to;
        try { to = call.getData().getLong("toUserId"); } catch (Exception e) { to = -1; }
        if (from == -1 || to == -1) { call.reject("userId and toUserId required"); return; }
        final long toFinal = to;
        executor.execute(() -> {
            if (frDao().findBetween(from, toFinal) != null) { call.reject("Request already exists"); return; }
            FriendRequest req = new FriendRequest();
            req.fromUserId = from;
            req.toUserId = toFinal;
            req.status = "pending";
            req.createdAt = System.currentTimeMillis();
            req.id = frDao().insert(req);
            JSObject r = new JSObject();
            r.put("request", requestJson(req));
            call.resolve(r);
        });
    }

    @PluginMethod
    public void respondToRequest(PluginCall call) {
        long id;
        try { id = call.getData().getLong("id"); } catch (Exception e) { call.reject("id required"); return; }
        String status = call.getString("status");
        if (status == null) { call.reject("status required"); return; }
        executor.execute(() -> {
            FriendRequest req = frDao().findById(id);
            if (req == null) { call.reject("Not found"); return; }
            req.status = status;
            frDao().update(req);
            JSObject r = new JSObject();
            r.put("request", requestJson(req));
            call.resolve(r);
        });
    }

    @PluginMethod
    public void getFriends(PluginCall call) {
        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }
        executor.execute(() -> {
            List<FriendRequest> accepted = frDao().findAccepted(uid);
            List<Long> friendIds = new ArrayList<>();
            for (FriendRequest r : accepted) {
                friendIds.add(r.fromUserId == uid ? r.toUserId : r.fromUserId);
            }
            List<User> users = friendIds.isEmpty() ? new ArrayList<>() : userDao().findByIds(friendIds);
            JSArray arr = new JSArray();
            for (User u : users) arr.put(userJson(u));
            JSObject r = new JSObject();
            r.put("friends", arr);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void getPendingRequests(PluginCall call) {
        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }
        executor.execute(() -> {
            List<FriendRequest> pending = frDao().findPendingForUser(uid);
            JSArray arr = new JSArray();
            for (FriendRequest req : pending) {
                JSObject obj = requestJson(req);
                User sender = userDao().findById(req.fromUserId);
                if (sender != null) obj.put("fromUser", userJson(sender));
                arr.put(obj);
            }
            JSObject r = new JSObject();
            r.put("requests", arr);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void removeFriend(PluginCall call) {
        long uid = requireUserId(call);
        long friendId;
        try { friendId = call.getData().getLong("friendId"); } catch (Exception e) { friendId = -1; }
        if (uid == -1 || friendId == -1) { call.reject("userId and friendId required"); return; }
        final long fid = friendId;
        executor.execute(() -> {
            FriendRequest req = frDao().findBetween(uid, fid);
            if (req != null) frDao().delete(req.id);
            call.resolve();
        });
    }

    @PluginMethod
    public void updateLastSeen(PluginCall call) {
        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }
        executor.execute(() -> {
            userDao().updateLastSeen(uid, System.currentTimeMillis());
            call.resolve();
        });
    }

    // ── DM Messages ──────────────────────────────────────────────────────────

    @PluginMethod
    public void sendMessage(PluginCall call) {
        long from = requireUserId(call);
        long to;
        try { to = call.getData().getLong("toUserId"); } catch (Exception e) { to = -1; }
        if (from == -1 || to == -1) { call.reject("userId and toUserId required"); return; }
        String type = call.getString("type", "text");
        String content = call.getString("content", "");
        String filePath = call.getString("filePath", "");
        final long toFinal = to;
        executor.execute(() -> {
            Message msg = new Message();
            msg.fromUserId = from;
            msg.toUserId = toFinal;
            msg.type = type;
            msg.content = content;
            msg.filePath = filePath;
            msg.createdAt = System.currentTimeMillis();
            msg.readAt = 0;
            msg.id = msgDao().insert(msg);
            JSObject r = new JSObject();
            r.put("message", messageJson(msg));
            call.resolve(r);
        });
    }

    @PluginMethod
    public void getMessages(PluginCall call) {
        long uid = requireUserId(call);
        long otherId;
        try { otherId = call.getData().getLong("otherId"); } catch (Exception e) { otherId = -1; }
        if (uid == -1 || otherId == -1) { call.reject("userId and otherId required"); return; }
        final long other = otherId;
        executor.execute(() -> {
            List<Message> msgs = msgDao().findConversation(uid, other);
            msgDao().markRead(other, uid, System.currentTimeMillis());
            JSArray arr = new JSArray();
            for (Message m : msgs) arr.put(messageJson(m));
            JSObject r = new JSObject();
            r.put("messages", arr);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void getUnreadCount(PluginCall call) {
        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }
        executor.execute(() -> {
            List<Message> unread = msgDao().findUnread(uid);
            JSObject r = new JSObject();
            r.put("count", unread.size());
            call.resolve(r);
        });
    }

    // ── Groups ────────────────────────────────────────────────────────────────

    @PluginMethod
    public void createGroup(PluginCall call) {
        long uid = requireUserId(call);
        String name = call.getString("name");
        if (uid == -1 || name == null || name.trim().isEmpty()) {
            call.reject("userId and name required"); return;
        }
        // memberIds JSON array of additional user ids
        String memberIdsJson = call.getString("memberIds", "[]");
        executor.execute(() -> {
            long now = System.currentTimeMillis();
            Group g = new Group();
            g.name = name.trim();
            g.createdBy = uid;
            g.createdAt = now;
            g.id = groupDao().insert(g);

            // add creator
            GroupMember creator = new GroupMember();
            creator.groupId = g.id;
            creator.userId = uid;
            creator.joinedAt = now;
            memberDao().insert(creator);

            // add extra members
            try {
                JSONArray arr = new JSONArray(memberIdsJson);
                for (int i = 0; i < arr.length(); i++) {
                    long memberId = arr.getLong(i);
                    if (memberId != uid) {
                        GroupMember m = new GroupMember();
                        m.groupId = g.id;
                        m.userId = memberId;
                        m.joinedAt = now;
                        memberDao().insert(m);
                    }
                }
            } catch (Exception ignored) {}

            JSObject r = new JSObject();
            r.put("group", groupJson(g, uid));
            call.resolve(r);
        });
    }

    @PluginMethod
    public void getGroups(PluginCall call) {
        long uid = requireUserId(call);
        if (uid == -1) { call.reject("userId required"); return; }
        executor.execute(() -> {
            List<Group> groups = groupDao().findForUser(uid);
            JSArray arr = new JSArray();
            for (Group g : groups) arr.put(groupJson(g, uid));
            JSObject r = new JSObject();
            r.put("groups", arr);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void addGroupMember(PluginCall call) {
        long groupId;
        long newUserId;
        try { groupId = call.getData().getLong("groupId"); } catch (Exception e) { call.reject("groupId required"); return; }
        try { newUserId = call.getData().getLong("newUserId"); } catch (Exception e) { call.reject("newUserId required"); return; }
        final long gid = groupId, nuid = newUserId;
        executor.execute(() -> {
            if (memberDao().findMembership(gid, nuid) != null) { call.reject("Already a member"); return; }
            GroupMember m = new GroupMember();
            m.groupId = gid;
            m.userId = nuid;
            m.joinedAt = System.currentTimeMillis();
            memberDao().insert(m);
            call.resolve();
        });
    }

    @PluginMethod
    public void getGroupMembers(PluginCall call) {
        long groupId;
        try { groupId = call.getData().getLong("groupId"); } catch (Exception e) { call.reject("groupId required"); return; }
        final long gid = groupId;
        executor.execute(() -> {
            List<GroupMember> members = memberDao().findByGroup(gid);
            JSArray arr = new JSArray();
            for (GroupMember gm : members) {
                User u = userDao().findById(gm.userId);
                if (u != null) arr.put(userJson(u));
            }
            JSObject r = new JSObject();
            r.put("members", arr);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void sendGroupMessage(PluginCall call) {
        long uid = requireUserId(call);
        long groupId;
        try { groupId = call.getData().getLong("groupId"); } catch (Exception e) { call.reject("groupId required"); return; }
        String type = call.getString("type", "text");
        String content = call.getString("content", "");
        String filePath = call.getString("filePath", "");
        final long gid = groupId;
        executor.execute(() -> {
            // verify membership
            if (memberDao().findMembership(gid, uid) == null) { call.reject("Not a group member"); return; }
            GroupMessage msg = new GroupMessage();
            msg.groupId = gid;
            msg.fromUserId = uid;
            msg.type = type;
            msg.content = content;
            msg.filePath = filePath;
            msg.createdAt = System.currentTimeMillis();
            msg.id = gmDao().insert(msg);
            JSObject r = new JSObject();
            r.put("message", groupMsgJson(msg));
            call.resolve(r);
        });
    }

    @PluginMethod
    public void getGroupMessages(PluginCall call) {
        long groupId;
        long uid = requireUserId(call);
        try { groupId = call.getData().getLong("groupId"); } catch (Exception e) { call.reject("groupId required"); return; }
        final long gid = groupId;
        executor.execute(() -> {
            if (memberDao().findMembership(gid, uid) == null) { call.reject("Not a group member"); return; }
            List<GroupMessage> msgs = gmDao().findByGroup(gid);
            JSArray arr = new JSArray();
            for (GroupMessage m : msgs) {
                JSObject obj = groupMsgJson(m);
                User sender = userDao().findById(m.fromUserId);
                if (sender != null) obj.put("senderName", sender.name);
                arr.put(obj);
            }
            JSObject r = new JSObject();
            r.put("messages", arr);
            call.resolve(r);
        });
    }

    // ── JSON helpers ──────────────────────────────────────────────────────────

    private JSObject userJson(User u) {
        JSObject obj = new JSObject();
        obj.put("id", u.id);
        obj.put("name", u.name);
        obj.put("email", u.email);
        obj.put("handle", u.handle != null ? u.handle : "");
        obj.put("lastSeen", u.lastSeen);
        obj.put("createdAt", u.createdAt);
        return obj;
    }

    private JSObject requestJson(FriendRequest r) {
        JSObject obj = new JSObject();
        obj.put("id", r.id);
        obj.put("fromUserId", r.fromUserId);
        obj.put("toUserId", r.toUserId);
        obj.put("status", r.status);
        obj.put("createdAt", r.createdAt);
        return obj;
    }

    private JSObject messageJson(Message m) {
        JSObject obj = new JSObject();
        obj.put("id", m.id);
        obj.put("fromUserId", m.fromUserId);
        obj.put("toUserId", m.toUserId);
        obj.put("type", m.type);
        obj.put("content", m.content != null ? m.content : "");
        obj.put("filePath", m.filePath != null ? m.filePath : "");
        obj.put("createdAt", m.createdAt);
        obj.put("readAt", m.readAt);
        return obj;
    }

    private JSObject groupJson(Group g, long currentUserId) {
        JSObject obj = new JSObject();
        obj.put("id", g.id);
        obj.put("name", g.name);
        obj.put("createdBy", g.createdBy);
        obj.put("createdAt", g.createdAt);
        // member count
        List<GroupMember> members = memberDao().findByGroup(g.id);
        obj.put("memberCount", members.size());
        // last message preview
        GroupMessage last = gmDao().findLatest(g.id);
        if (last != null) {
            obj.put("lastMessage", last.content != null ? last.content : "");
            obj.put("lastMessageAt", last.createdAt);
            obj.put("lastMessageType", last.type);
        }
        return obj;
    }

    private JSObject groupMsgJson(GroupMessage m) {
        JSObject obj = new JSObject();
        obj.put("id", m.id);
        obj.put("groupId", m.groupId);
        obj.put("fromUserId", m.fromUserId);
        obj.put("type", m.type);
        obj.put("content", m.content != null ? m.content : "");
        obj.put("filePath", m.filePath != null ? m.filePath : "");
        obj.put("createdAt", m.createdAt);
        return obj;
    }
}
