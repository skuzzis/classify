import { registerPlugin } from '@capacitor/core';

export interface FriendUser {
    id: number;
    name: string;
    email: string;
    handle: string;
    lastSeen: number;
    createdAt: number;
}

export interface FriendRequest {
    id: number;
    fromUserId: number;
    toUserId: number;
    status: 'pending' | 'accepted' | 'declined';
    createdAt: number;
    fromUser?: FriendUser;
}

export interface ChatMessage {
    id: number;
    fromUserId: number;
    toUserId: number;
    type: MessageType;
    content: string;
    filePath: string;
    createdAt: number;
    readAt: number;
}

export interface GroupMessage {
    id: number;
    groupId: number;
    fromUserId: number;
    type: MessageType;
    content: string;
    filePath: string;
    createdAt: number;
    senderName?: string;
}

export interface ChatGroup {
    id: number;
    name: string;
    createdBy: number;
    createdAt: number;
    memberCount: number;
    lastMessage?: string;
    lastMessageAt?: number;
    lastMessageType?: MessageType;
}

export type MessageType = 'text' | 'audio' | 'recording' | 'note' | 'material';

export interface SharedRef {
    refType: 'note' | 'recording' | 'material';
    refId: number;
    title: string;
    subtitle?: string;
    // note: embedded strokes JSON string + canvas height
    strokesJson?: string;
    virtualHeight?: number;
    // material: mime type for icon + open
    mimeType?: string;
    fileName?: string;
}

export interface FriendsPlugin {
    getUserByHandle(options: { handle: string }): Promise<{ user: FriendUser }>;
    sendFriendRequest(options: { userId: number; toUserId: number }): Promise<{ request: FriendRequest }>;
    respondToRequest(options: { id: number; status: 'accepted' | 'declined' }): Promise<{ request: FriendRequest }>;
    getFriends(options: { userId: number }): Promise<{ friends: FriendUser[] }>;
    getPendingRequests(options: { userId: number }): Promise<{ requests: FriendRequest[] }>;
    removeFriend(options: { userId: number; friendId: number }): Promise<void>;
    updateLastSeen(options: { userId: number }): Promise<void>;

    sendMessage(options: { userId: number; toUserId: number; type: MessageType; content: string; filePath?: string }): Promise<{ message: ChatMessage }>;
    getMessages(options: { userId: number; otherId: number }): Promise<{ messages: ChatMessage[] }>;
    getUnreadCount(options: { userId: number }): Promise<{ count: number }>;

    createGroup(options: { userId: number; name: string; memberIds: string }): Promise<{ group: ChatGroup }>;
    getGroups(options: { userId: number }): Promise<{ groups: ChatGroup[] }>;
    addGroupMember(options: { groupId: number; newUserId: number }): Promise<void>;
    getGroupMembers(options: { groupId: number }): Promise<{ members: FriendUser[] }>;
    sendGroupMessage(options: { userId: number; groupId: number; type: MessageType; content: string; filePath?: string }): Promise<{ message: GroupMessage }>;
    getGroupMessages(options: { userId: number; groupId: number }): Promise<{ messages: GroupMessage[] }>;
}

export const Friends = registerPlugin<FriendsPlugin>('Friends');

export function formatLastSeen(lastSeen: number): string {
    if (!lastSeen) return 'Necunoscut';
    const diff = Date.now() - lastSeen;
    const min = Math.floor(diff / 60000);
    if (min < 2) return 'Online acum';
    if (min < 60) return `Acum ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `Acum ${h}h`;
    const d = Math.floor(h / 24);
    if (d === 1) return 'Ieri';
    return `Acum ${d} zile`;
}

export function isOnline(lastSeen: number): boolean {
    return Date.now() - lastSeen < 3 * 60 * 1000;
}

export function buildShareRef(ref: SharedRef): string {
    return JSON.stringify(ref);
}

export function parseShareRef(content: string): SharedRef | null {
    try { return JSON.parse(content) as SharedRef; } catch { return null; }
}
