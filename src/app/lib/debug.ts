import { registerPlugin } from '@capacitor/core';
import { AuthUser } from './auth';

interface DbInfo {
    dbName: string;
    dbVersion: number;
    userCount: number;
    noteCount: number;
    subjectCount: number;
}

interface UserListItem {
    id: number;
    name: string;
    email: string;
    handle: string;
    lastSeen: number;
}

interface DebugPlugin {
    deleteDatabase(): Promise<void>;
    listUsers(): Promise<{ users: UserListItem[] }>;
    switchAccount(options: { id: number }): Promise<AuthUser>;
    getDatabaseInfo(): Promise<DbInfo>;
}

export const Debug = registerPlugin<DebugPlugin>('Debug');
export type { DbInfo, UserListItem };
