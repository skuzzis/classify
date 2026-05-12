import { registerPlugin } from '@capacitor/core';

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    handle: string;
    role: 'student' | 'teacher';
    year: number;
    semester: number;
    lastSeen: number;
    createdAt: number;
}

export interface AuthPlugin {
    register(options: { name: string; email: string; password: string; role: 'student' | 'teacher'; year?: number; semester?: number }): Promise<AuthUser>;
    login(options: { email: string; password: string }): Promise<AuthUser>;
    getUser(options: { id: number }): Promise<AuthUser>;
    updateProfile(options: { id: number; name?: string; year?: number; semester?: number }): Promise<AuthUser>;
}

export const Auth = registerPlugin<AuthPlugin>('Auth');

const SESSION_KEY = 'classify_user';

export function saveSession(user: AuthUser) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function loadSession(): AuthUser | null {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
}

export function clearSession() {
    localStorage.removeItem(SESSION_KEY);
}
