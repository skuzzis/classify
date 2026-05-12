import { registerPlugin } from '@capacitor/core';

export interface RecordingRecord {
    id: number;
    userId: number;
    title: string;
    subject: string;
    filePath: string;
    durationMs: number;
    createdAt: number;
}

export interface RecordingsPlugin {
    requestPermission(): Promise<{ granted: boolean }>;
    startRecording(): Promise<void>;
    stopRecording(options: { userId: number; title: string; subject: string }): Promise<RecordingRecord>;
    getRecordings(options: { userId: number }): Promise<{ recordings: RecordingRecord[] }>;
    deleteRecording(options: { id: number; userId: number }): Promise<void>;
    getAudioUri(options: { id: number }): Promise<{ uri: string }>;
}

export const Recordings = registerPlugin<RecordingsPlugin>('Recordings');

export function fmtDuration(ms: number): string {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem.toString().padStart(2, '0')}`;
}
