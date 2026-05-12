import { registerPlugin } from '@capacitor/core';

export interface PresenceSession {
    id: number;
    teacherId: number;
    subjectId: number;
    subjectName: string;
    label: string;
    secret: string;
    startedAt: number;
    endedAt: number;
    active: boolean;
    currentToken: string;
    expiresInMs: number;
}

export interface PresenceRecord {
    id: number;
    sessionId: number;
    studentId: number;
    studentName: string;
    markedAt: number;
}

export interface MarkResult {
    alreadyMarked: boolean;
    sessionId: number;
    subjectName: string;
    label: string;
}

export interface PresencePlugin {
    startSession(options: { teacherId: number; subjectId: number; subjectName: string; label: string }): Promise<PresenceSession>;
    getToken(options: { sessionId: number }): Promise<{ token: string; window: number; expiresInMs: number }>;
    endSession(options: { sessionId: number; teacherId: number }): Promise<void>;
    getSessions(options: { teacherId: number }): Promise<{ sessions: PresenceSession[] }>;
    getAttendance(options: { sessionId: number }): Promise<{ records: PresenceRecord[]; count: number }>;
    markPresence(options: { studentId: number; token: string; studentName: string }): Promise<MarkResult>;
    checkPresence(options: { sessionId: number; studentId: number }): Promise<{ present: boolean }>;
}

export const Presence = registerPlugin<PresencePlugin>('Presence');

export const WINDOW_MS = 30_000;
