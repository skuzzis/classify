import { registerPlugin } from '@capacitor/core';

export interface NoteRecord {
    id: number;
    userId: number;
    title: string;
    subject: string;
    subjectColor: string;
    subjectBg: string;
    tags: string;        // JSON string "["tag1","tag2"]"
    bookmarked: boolean;
    strokesJson: string; // JSON string of Stroke[]
    createdAt: number;
    updatedAt: number;
    virtualHeight: number;
}

export interface NotesPlugin {
    getNotes(options: { userId: number }): Promise<{ notes: NoteRecord[] }>;
    createNote(options: {
        userId: number;
        title: string;
        subject: string;
        subjectColor: string;
        subjectBg: string;
        tags: string;
        strokesJson: string;
        virtualHeight: number;
    }): Promise<NoteRecord>;
    updateNote(options: Partial<NoteRecord> & { id: number; userId: number }): Promise<NoteRecord>;
    deleteNote(options: { id: number; userId: number }): Promise<void>;
}

export const Notes = registerPlugin<NotesPlugin>('Notes');
