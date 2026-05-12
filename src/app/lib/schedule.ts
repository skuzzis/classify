import { registerPlugin } from '@capacitor/core';

export interface ScheduleEntryRecord {
    id: number;
    userId: number;
    subjectId: number;
    subjectName: string;
    subjectColor: string;
    subjectBg: string;
    dayOfWeek: number; // 0=Mon … 6=Sun
    startTime: string; // "HH:mm"
    endTime: string;
    room: string;
    professor: string;
    recurrence: 'weekly' | 'biweekly';
    weekParity: number; // 0=every, 1=odd ISO weeks, 2=even ISO weeks
    createdAt: number;
}

export interface SchedulePlugin {
    addEntry(options: {
        userId: number; isTeacher?: boolean; subjectId: number; subjectName: string;
        subjectColor: string; subjectBg: string; dayOfWeek: number;
        startTime: string; endTime: string; room: string; professor: string;
        recurrence: string; weekParity: number;
    }): Promise<ScheduleEntryRecord>;
    updateEntry(options: Partial<ScheduleEntryRecord> & { id: number; userId: number }): Promise<ScheduleEntryRecord>;
    getEntries(options: { userId: number }): Promise<{ entries: ScheduleEntryRecord[] }>;
    deleteEntry(options: { id: number; userId: number }): Promise<void>;
}

export const Schedule = registerPlugin<SchedulePlugin>('Schedule');

export const DAYS = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'];
export const DAYS_SHORT = ['Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ', 'Du'];

export function dateToISOWeek(date: Date): number {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    const week1 = new Date(d.getFullYear(), 0, 4);
    return 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
}

export function currentISOWeek(): number {
    return dateToISOWeek(new Date());
}

export function entryVisibleThisWeek(entry: ScheduleEntryRecord, isoWeek: number): boolean {
if (!entry.recurrence || entry.recurrence === 'weekly') return true;
    if (entry.recurrence === 'biweekly') {
        const parity = Number(entry.weekParity);
        if (parity === 1) return isoWeek % 2 === 1;
        if (parity === 2) return isoWeek % 2 === 0;
    }
    return true;
}

export function timeToMinutes(t: string): number {
    if (!t || !t.includes(':')) return 0;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
}

export function minutesToTime(m: number): string {
    return `${Math.floor(m / 60).toString().padStart(2, '0')}:${(m % 60).toString().padStart(2, '0')}`;
}
