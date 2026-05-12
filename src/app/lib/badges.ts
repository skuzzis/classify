import { registerPlugin } from '@capacitor/core';
import { badgeEvents } from './badgeEvents';

export type BadgeKey =
    | 'first_material'
    | 'first_note'
    | 'first_recording'
    | 'first_friend'
    | 'first_group';

export interface BadgeRecord {
    id: number;
    userId: number;
    badgeKey: BadgeKey;
    earnedAt: number;
}

export interface BadgesPlugin {
    awardBadge(options: { userId: number; badgeKey: BadgeKey }): Promise<{ awarded: boolean; badge?: BadgeRecord }>;
    getBadges(options: { userId: number }): Promise<{ badges: BadgeRecord[] }>;
}

export const BadgesAPI = registerPlugin<BadgesPlugin>('Badges');

export interface BadgeMeta {
    key: BadgeKey;
    emoji: string;
    label: string;
    description: string;
    color: string;
    bg: string;
}

export const ALL_BADGES: BadgeMeta[] = [
    { key: 'first_note',      emoji: '✏️',  label: 'Prima notiță',       description: 'Ai creat prima ta notiță',          color: '#7C3AED', bg: '#EDE9FE' },
    { key: 'first_recording', emoji: '🎙️', label: 'Prima înregistrare', description: 'Ai înregistrat primul curs',          color: '#DC2626', bg: '#FEE2E2' },
    { key: 'first_material',  emoji: '📄',  label: 'Primul material',    description: 'Ai adăugat primul material',          color: '#2563EB', bg: '#EFF6FF' },
    { key: 'first_friend',    emoji: '🤝',  label: 'Primul prieten',     description: 'Ai adăugat primul prieten',           color: '#059669', bg: '#ECFDF5' },
    { key: 'first_group',     emoji: '👥',  label: 'Primul grup',        description: 'Ai creat primul grup de chat',        color: '#D97706', bg: '#FFFBEB' },
];

export async function tryAwardBadge(userId: number, key: BadgeKey): Promise<boolean> {
    try {
        const { awarded } = await BadgesAPI.awardBadge({ userId, badgeKey: key });
        if (awarded) {
            const meta = ALL_BADGES.find(b => b.key === key);
            if (meta) badgeEvents.emit(meta);
        }
        return awarded;
    } catch {
        return false;
    }
}
