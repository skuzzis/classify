import { registerPlugin } from '@capacitor/core';

export interface MaterialRecord {
    id: number;
    userId: number;
    subjectId: number;
    title: string;
    fileName: string;
    filePath: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: number;
}

export interface LinkRecord {
    id: number;
    userId: number;
    subjectId: number;
    title: string;
    url: string;
    description: string;
    createdAt: number;
}

export interface MaterialsPlugin {
    pickFile(options: { userId: number; subjectId: number }): Promise<MaterialRecord>;
    getMaterials(options: { userId: number }): Promise<{ materials: MaterialRecord[] }>;
    deleteMaterial(options: { id: number; userId: number }): Promise<void>;
    openFile(options: { id: number }): Promise<void>;
    addLink(options: { userId: number; subjectId: number; title: string; url: string; description: string }): Promise<LinkRecord>;
    getLinks(options: { userId: number }): Promise<{ links: LinkRecord[] }>;
    deleteLink(options: { id: number; userId: number }): Promise<void>;
}

export const Materials = registerPlugin<MaterialsPlugin>('Materials');

export function fmtSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function mimeToLabel(mime: string): string {
    if (mime.includes('pdf')) return 'PDF';
    if (mime.includes('powerpoint') || mime.includes('presentation')) return 'PPT';
    if (mime.includes('word') || mime.includes('document')) return 'DOC';
    if (mime.includes('zip') || mime.includes('rar')) return 'ZIP';
    if (mime.startsWith('image/')) return 'IMG';
    return 'FILE';
}

export function mimeColor(label: string): { color: string; bg: string } {
    const map: Record<string, { color: string; bg: string }> = {
        PDF:  { color: '#EF4444', bg: '#FEF2F2' },
        PPT:  { color: '#F97316', bg: '#FFF7ED' },
        DOC:  { color: '#2563EB', bg: '#EFF6FF' },
        ZIP:  { color: '#6B7280', bg: '#F3F4F6' },
        IMG:  { color: '#059669', bg: '#ECFDF5' },
        FILE: { color: '#6B7280', bg: '#F3F4F6' },
    };
    return map[label] ?? map.FILE;
}
