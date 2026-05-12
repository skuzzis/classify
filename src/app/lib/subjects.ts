import { registerPlugin } from '@capacitor/core';

export interface SubjectRecord {
    id: number;
    userId: number;
    teacherId: number;
    name: string;
    abbreviation: string;
    color: string;
    bg: string;
    year: number;
    semester: number;
    createdAt: number;
    enrolled?: boolean;
}

export interface StudentInfo {
    id: number;
    name: string;
    handle: string;
    year: number;
    semester: number;
}

export interface GradeRecord {
    id: number;
    subjectId: number;
    studentId: number;
    teacherId: number;
    value: number;
    label: string;
    gradedAt: number;
}

export interface GradeInput {
    studentId: number;
    value: number;
    label?: string;
}

export interface SubjectsPlugin {
    // Teacher
    createSubject(options: { teacherId: number; name: string; abbreviation?: string; color: string; bg: string; year: number; semester: number }): Promise<SubjectRecord>;
    updateSubject(options: { id: number; teacherId: number; name?: string; abbreviation?: string; color?: string; bg?: string; year?: number; semester?: number }): Promise<SubjectRecord>;
    getTeacherSubjects(options: { teacherId: number }): Promise<{ subjects: SubjectRecord[] }>;
    getSubjectStudents(options: { subjectId: number }): Promise<{ students: StudentInfo[] }>;
    deleteSubject(options: { id: number; teacherId: number }): Promise<void>;

    // Grades
    setGrades(options: { subjectId: number; teacherId: number; grades: GradeInput[] }): Promise<{ grades: GradeRecord[] }>;
    getGrades(options: { subjectId: number }): Promise<{ grades: GradeRecord[] }>;
    getStudentGrades(options: { studentId: number }): Promise<{ grades: GradeRecord[] }>;
    deleteGrade(options: { subjectId: number; studentId: number; teacherId: number }): Promise<void>;

    // Student
    getSubjects(options: { userId: number }): Promise<{ subjects: SubjectRecord[] }>;
    getAvailableSubjects(options: { year: number; semester: number; studentId: number }): Promise<{ subjects: SubjectRecord[] }>;
    enrollSubject(options: { subjectId: number; studentId: number }): Promise<void>;
    unenrollSubject(options: { subjectId: number; studentId: number }): Promise<void>;
}

export const Subjects = registerPlugin<SubjectsPlugin>('Subjects');

export const SUBJECT_COLORS = [
    { color: '#7C3AED', bg: '#EDE9FE' },
    { color: '#2563EB', bg: '#EFF6FF' },
    { color: '#059669', bg: '#ECFDF5' },
    { color: '#D97706', bg: '#FFFBEB' },
    { color: '#DC2626', bg: '#FEF2F2' },
    { color: '#0891B2', bg: '#ECFEFF' },
    { color: '#7C3AED', bg: '#F5F3FF' },
    { color: '#BE185D', bg: '#FDF2F8' },
];
