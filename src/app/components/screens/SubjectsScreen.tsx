import { useState, useEffect } from 'react';
import { X, Plus, Pencil, Trash2, BookOpen, Users, ChevronRight, GraduationCap, Check, Star, Award } from 'lucide-react';
import { Subjects, SubjectRecord, StudentInfo, GradeRecord, GradeInput, SUBJECT_COLORS } from '../../lib/subjects';
import { useAuth } from '../../context/AuthContext';

const PALETTE = SUBJECT_COLORS;

// ── Shared helpers ─────────────────────────────────────────────────────────────

function SubjectBadge({ s }: { s: SubjectRecord }) {
    return (
        <div className="flex items-center justify-center rounded-xl shrink-0"
            style={{ width: 42, height: 42, background: s.bg }}>
            <span className="text-xs font-bold" style={{ color: s.color }}>{s.abbreviation}</span>
        </div>
    );
}

function Toast({ msg }: { msg: string }) {
    return (
        <div className="fixed bottom-24 left-4 right-4 z-50 rounded-2xl px-4 py-3 text-xs text-white font-medium"
            style={{ background: '#EF4444', boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
            {msg}
        </div>
    );
}

// ── Teacher screen ─────────────────────────────────────────────────────────────

type TeacherFormState = {
    name: string; abbreviation: string;
    color: string; bg: string;
    year: number; semester: number;
};
const DEFAULT_T_FORM: TeacherFormState = {
    name: '', abbreviation: '',
    color: PALETTE[0].color, bg: PALETTE[0].bg,
    year: 1, semester: 1,
};

function TeacherSubjectsScreen() {
    const { user } = useAuth();
    const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editTarget, setEditTarget] = useState<SubjectRecord | null>(null);
    const [form, setForm] = useState<TeacherFormState>(DEFAULT_T_FORM);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState<string | null>(null);
    const [studentsModal, setStudentsModal] = useState<{ subject: SubjectRecord; students: StudentInfo[] } | null>(null);
    const [gradingModal, setGradingModal] = useState<{ subject: SubjectRecord; students: StudentInfo[]; existingGrades: GradeRecord[] } | null>(null);
    const [gradeInputs, setGradeInputs] = useState<Record<number, { value: string; label: string }>>({});
    const [bulkValue, setBulkValue] = useState('');
    const [bulkLabel, setBulkLabel] = useState('');
    const [selectedStudents, setSelectedStudents] = useState<Set<number>>(new Set());
    const [savingGrades, setSavingGrades] = useState(false);

    const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 4000); };

    const load = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const { subjects: list } = await Subjects.getTeacherSubjects({ teacherId: user.id });
            setSubjects(list);
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
        finally { setLoading(false); }
    };

    useEffect(() => { load(); }, [user]);

    const openCreate = () => { setEditTarget(null); setForm(DEFAULT_T_FORM); setShowForm(true); };
    const openEdit = (s: SubjectRecord) => {
        setEditTarget(s);
        setForm({ name: s.name, abbreviation: s.abbreviation, color: s.color, bg: s.bg, year: s.year, semester: s.semester });
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!user || !form.name.trim()) return;
        setSaving(true);
        try {
            if (editTarget) {
                const updated = await Subjects.updateSubject({ id: editTarget.id, teacherId: user.id, ...form });
                setSubjects(prev => prev.map(s => s.id === updated.id ? updated : s));
            } else {
                const created = await Subjects.createSubject({ teacherId: user.id, ...form });
                setSubjects(prev => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
            }
            setShowForm(false);
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
        finally { setSaving(false); }
    };

    const handleDelete = async (s: SubjectRecord) => {
        if (!user) return;
        try {
            await Subjects.deleteSubject({ id: s.id, teacherId: user.id });
            setSubjects(prev => prev.filter(x => x.id !== s.id));
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
    };

    const openStudents = async (s: SubjectRecord) => {
        try {
            const { students } = await Subjects.getSubjectStudents({ subjectId: s.id });
            setStudentsModal({ subject: s, students });
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
    };

    const openGrading = async (s: SubjectRecord, students: StudentInfo[]) => {
        try {
            const { grades } = await Subjects.getGrades({ subjectId: s.id });
            const inputs: Record<number, { value: string; label: string }> = {};
            for (const st of students) {
                const existing = grades.find(g => g.studentId === st.id);
                inputs[st.id] = { value: existing ? String(existing.value) : '', label: existing ? existing.label : '' };
            }
            setGradeInputs(inputs);
            setSelectedStudents(new Set());
            setBulkValue('');
            setBulkLabel('');
            setGradingModal({ subject: s, students, existingGrades: grades });
            setStudentsModal(null);
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
    };

    const applyBulk = () => {
        if (!gradingModal || !bulkValue) return;
        const val = parseFloat(bulkValue);
        if (isNaN(val) || val < 1 || val > 10) return;
        const targets = selectedStudents.size > 0 ? selectedStudents : new Set(gradingModal.students.map(s => s.id));
        setGradeInputs(prev => {
            const next = { ...prev };
            targets.forEach(id => { next[id] = { value: bulkValue, label: bulkLabel || prev[id]?.label || '' }; });
            return next;
        });
    };

    const saveGrades = async () => {
        if (!gradingModal || !user) return;
        setSavingGrades(true);
        try {
            const grades: GradeInput[] = [];
            for (const st of gradingModal.students) {
                const inp = gradeInputs[st.id];
                if (!inp?.value) continue;
                const val = parseFloat(inp.value);
                if (isNaN(val)) continue;
                grades.push({ studentId: st.id, value: Math.min(10, Math.max(1, val)), label: inp.label });
            }
            if (grades.length === 0) { showToast('Nicio notă de salvat'); return; }
            await Subjects.setGrades({ subjectId: gradingModal.subject.id, teacherId: user.id, grades });
            showToast(`${grades.length} note salvate`);
            setGradingModal(null);
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
        finally { setSavingGrades(false); }
    };

    return (
        <div className="flex flex-col h-full bg-[#F8F7FF]">
            {toast && <Toast msg={toast} />}

            {/* Header */}
            <div className="px-5 pt-3 pb-5"
                style={{ background: 'linear-gradient(145deg,#1E1B4B 0%,#4F46E5 100%)', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
                <div className="flex items-center justify-between mb-1">
                    <div>
                        <h1 className="text-white text-base font-bold">Materiile mele</h1>
                        <p className="text-white/60 text-xs">Profesor</p>
                    </div>
                    <button onClick={openCreate}
                        className="flex items-center gap-1.5 rounded-xl px-3 py-2"
                        style={{ background: 'rgba(255,255,255,0.18)' }}>
                        <Plus size={13} color="white" />
                        <span className="text-white text-xs font-semibold">Materie nouă</span>
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6" style={{ scrollbarWidth: 'none' }}>
                {loading ? (
                    <div className="flex justify-center py-12">
                        <div className="rounded-full w-6 h-6 border-2 border-violet-300 border-t-violet-600 animate-spin" />
                    </div>
                ) : subjects.length === 0 ? (
                    <div className="flex flex-col items-center py-16 gap-3">
                        <div className="flex items-center justify-center rounded-full" style={{ width: 64, height: 64, background: '#EDE9FE' }}>
                            <GraduationCap size={28} color="#7C3AED" />
                        </div>
                        <p className="text-gray-500 text-sm font-medium">Nicio materie creată</p>
                        <button onClick={openCreate} className="mt-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white" style={{ background: '#7C3AED' }}>
                            Creează prima materie
                        </button>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {subjects.map(s => (
                            <div key={s.id} className="bg-white rounded-2xl px-4 py-3"
                                style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)', borderLeft: `3px solid ${s.color}` }}>
                                <div className="flex items-center gap-3">
                                    <SubjectBadge s={s} />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[#1E1B4B] text-sm font-semibold truncate">{s.name}</p>
                                        <p className="text-gray-400 text-[10px]">Anul {s.year} · Sem. {s.semester}</p>
                                    </div>
                                    <button onClick={() => openEdit(s)} className="p-1.5">
                                        <Pencil size={14} color="#9CA3AF" />
                                    </button>
                                    <button onClick={() => handleDelete(s)} className="p-1.5">
                                        <Trash2 size={14} color="#D1D5DB" />
                                    </button>
                                </div>
                                <button onClick={() => openStudents(s)}
                                    className="mt-2.5 flex items-center gap-2 w-full rounded-xl px-3 py-2"
                                    style={{ background: s.bg }}>
                                    <Users size={13} style={{ color: s.color }} />
                                    <span className="text-xs font-medium flex-1 text-left" style={{ color: s.color }}>
                                        Vezi studenții înscriși
                                    </span>
                                    <ChevronRight size={13} style={{ color: s.color }} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Create/Edit form sheet */}
            {showForm && (
                <div className="fixed inset-0 z-40 flex items-end" style={{ background: 'rgba(0,0,0,0.4)' }}
                    onClick={() => setShowForm(false)}>
                    <div className="w-full bg-white rounded-t-3xl p-6 space-y-4" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <p className="text-[#1E1B4B] text-sm font-bold">{editTarget ? 'Editează materia' : 'Materie nouă'}</p>
                            <button onClick={() => setShowForm(false)}><X size={18} color="#9CA3AF" /></button>
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Numele materiei *</label>
                            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                                placeholder="ex: Algoritmi și Structuri de Date"
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-indigo-400" />
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Abreviere</label>
                            <input value={form.abbreviation} onChange={e => setForm(f => ({ ...f, abbreviation: e.target.value }))}
                                placeholder="ex: ASD" maxLength={6}
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-indigo-400" />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">An</label>
                                <div className="flex gap-1 flex-wrap">
                                    {[1,2,3,4,5,6].map(y => (
                                        <button key={y} onClick={() => setForm(f => ({ ...f, year: y }))}
                                            className="w-8 h-8 rounded-lg text-xs font-bold transition-all"
                                            style={{ background: form.year === y ? '#7C3AED' : '#F3F4F6', color: form.year === y ? 'white' : '#6B7280' }}>
                                            {y}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Semestru</label>
                                <div className="flex gap-1">
                                    {[1,2].map(s => (
                                        <button key={s} onClick={() => setForm(f => ({ ...f, semester: s }))}
                                            className="w-8 h-8 rounded-lg text-xs font-bold transition-all"
                                            style={{ background: form.semester === s ? '#7C3AED' : '#F3F4F6', color: form.semester === s ? 'white' : '#6B7280' }}>
                                            {s}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-[#1E1B4B] mb-2 block">Culoare</label>
                            <div className="flex gap-2 flex-wrap">
                                {PALETTE.map((p, i) => (
                                    <button key={i} onClick={() => setForm(f => ({ ...f, color: p.color, bg: p.bg }))}
                                        className="rounded-full transition-transform"
                                        style={{ width: 28, height: 28, background: p.color, transform: form.color === p.color ? 'scale(1.25)' : 'scale(1)', outline: form.color === p.color ? `2px solid ${p.color}` : 'none', outlineOffset: 2 }} />
                                ))}
                            </div>
                        </div>

                        <button onClick={handleSave} disabled={!form.name.trim() || saving}
                            className="w-full rounded-xl py-3 text-sm font-semibold text-white disabled:opacity-50"
                            style={{ background: '#7C3AED' }}>
                            {saving ? 'Se salvează...' : editTarget ? 'Salvează' : 'Creează materia'}
                        </button>
                    </div>
                </div>
            )}

            {/* Students modal */}
            {studentsModal && (
                <div className="fixed inset-0 z-40 flex items-end" style={{ background: 'rgba(0,0,0,0.4)' }}
                    onClick={() => setStudentsModal(null)}>
                    <div className="w-full bg-white rounded-t-3xl p-6 space-y-4 max-h-[70vh] flex flex-col"
                        onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between shrink-0">
                            <div>
                                <p className="text-[#1E1B4B] text-sm font-bold">{studentsModal.subject.name}</p>
                                <p className="text-gray-400 text-xs">{studentsModal.students.length} studenți înscriși</p>
                            </div>
                            <button onClick={() => setStudentsModal(null)}><X size={18} color="#9CA3AF" /></button>
                        </div>
                        {studentsModal.students.length > 0 && (
                            <button onClick={() => openGrading(studentsModal.subject, studentsModal.students)}
                                className="shrink-0 flex items-center gap-2 w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
                                style={{ background: '#7C3AED' }}>
                                <Award size={15} color="white" />
                                Acordă note
                            </button>
                        )}
                        <div className="overflow-y-auto space-y-2" style={{ scrollbarWidth: 'none' }}>
                            {studentsModal.students.length === 0 ? (
                                <p className="text-center text-gray-400 text-sm py-8">Niciun student înscris</p>
                            ) : studentsModal.students.map(st => (
                                <div key={st.id} className="flex items-center gap-3 bg-gray-50 rounded-2xl px-3 py-2.5">
                                    <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                                        style={{ background: studentsModal.subject.bg }}>
                                        <span className="text-xs font-bold" style={{ color: studentsModal.subject.color }}>
                                            {st.name.charAt(0)}
                                        </span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-[#1E1B4B] truncate">{st.name}</p>
                                        <p className="text-[10px] text-gray-400">@{st.handle} · Anul {st.year} Sem. {st.semester}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Grading modal */}
            {gradingModal && (
                <div className="fixed inset-0 z-50 flex items-end" style={{ background: 'rgba(0,0,0,0.5)' }}
                    onClick={() => setGradingModal(null)}>
                    <div className="w-full bg-white rounded-t-3xl flex flex-col max-h-[90vh]"
                        onClick={e => e.stopPropagation()}>

                        {/* Modal header */}
                        <div className="px-6 pt-6 pb-4 shrink-0">
                            <div className="flex items-center justify-between mb-1">
                                <div>
                                    <p className="text-[#1E1B4B] text-sm font-bold">Acordă note</p>
                                    <p className="text-gray-400 text-xs">{gradingModal.subject.name}</p>
                                </div>
                                <button onClick={() => setGradingModal(null)}><X size={18} color="#9CA3AF" /></button>
                            </div>

                            {/* Bulk assign row */}
                            <div className="mt-4 bg-gray-50 rounded-2xl p-3 space-y-2">
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Acordă în masă</p>
                                <div className="flex gap-2 items-center">
                                    <input
                                        type="number" min="1" max="10" step="0.5"
                                        placeholder="Notă (1-10)"
                                        value={bulkValue}
                                        onChange={e => setBulkValue(e.target.value)}
                                        className="w-28 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400"
                                    />
                                    <input
                                        placeholder="Etichetă (opțional)"
                                        value={bulkLabel}
                                        onChange={e => setBulkLabel(e.target.value)}
                                        className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400"
                                    />
                                    <button onClick={applyBulk} disabled={!bulkValue}
                                        className="rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
                                        style={{ background: '#7C3AED' }}>
                                        Aplică
                                    </button>
                                </div>
                                <p className="text-[10px] text-gray-400">
                                    {selectedStudents.size > 0 ? `${selectedStudents.size} studenți selectați` : 'Toți studenții (niciun selecție)'}
                                </p>
                            </div>
                        </div>

                        {/* Per-student grade rows */}
                        <div className="flex-1 overflow-y-auto px-6 pb-4 space-y-2" style={{ scrollbarWidth: 'none' }}>
                            {gradingModal.students.map(st => {
                                const inp = gradeInputs[st.id] ?? { value: '', label: '' };
                                const selected = selectedStudents.has(st.id);
                                return (
                                    <div key={st.id}
                                        className="rounded-2xl px-3 py-2.5 transition-all"
                                        style={{ background: selected ? gradingModal.subject.bg : '#F9FAFB', border: selected ? `1.5px solid ${gradingModal.subject.color}` : '1.5px solid transparent' }}>
                                        <div className="flex items-center gap-2 mb-2">
                                            <button
                                                onClick={() => setSelectedStudents(prev => {
                                                    const next = new Set(prev);
                                                    next.has(st.id) ? next.delete(st.id) : next.add(st.id);
                                                    return next;
                                                })}
                                                className="w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all"
                                                style={{ borderColor: selected ? gradingModal.subject.color : '#D1D5DB', background: selected ? gradingModal.subject.color : 'white' }}>
                                                {selected && <Check size={10} color="white" />}
                                            </button>
                                            <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                                                style={{ background: gradingModal.subject.bg }}>
                                                <span className="text-[10px] font-bold" style={{ color: gradingModal.subject.color }}>
                                                    {st.name.charAt(0)}
                                                </span>
                                            </div>
                                            <p className="text-sm font-semibold text-[#1E1B4B] flex-1 truncate">{st.name}</p>
                                            {inp.value && (
                                                <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                                                    style={{ background: gradingModal.subject.bg, color: gradingModal.subject.color }}>
                                                    {parseFloat(inp.value) % 1 === 0 ? parseInt(inp.value) : parseFloat(inp.value).toFixed(1)}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex gap-2 pl-7">
                                            <input
                                                type="number" min="1" max="10" step="0.5"
                                                placeholder="Notă"
                                                value={inp.value}
                                                onChange={e => setGradeInputs(prev => ({ ...prev, [st.id]: { ...prev[st.id], value: e.target.value } }))}
                                                className="w-24 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-400"
                                            />
                                            <input
                                                placeholder="Etichetă"
                                                value={inp.label}
                                                onChange={e => setGradeInputs(prev => ({ ...prev, [st.id]: { ...prev[st.id], label: e.target.value } }))}
                                                className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-400"
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Save button */}
                        <div className="px-6 pb-6 pt-2 shrink-0">
                            <button onClick={saveGrades} disabled={savingGrades}
                                className="w-full rounded-xl py-3 text-sm font-semibold text-white disabled:opacity-50"
                                style={{ background: '#7C3AED' }}>
                                {savingGrades ? 'Se salvează...' : 'Salvează notele'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ── Student screen ─────────────────────────────────────────────────────────────

function StudentSubjectsScreen() {
    const { user } = useAuth();
    const [tab, setTab] = useState<'enrolled' | 'browse'>('enrolled');
    const [enrolled, setEnrolled] = useState<SubjectRecord[]>([]);
    const [available, setAvailable] = useState<SubjectRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState<string | null>(null);
    const [enrolling, setEnrolling] = useState<number | null>(null);
    const [gradesModal, setGradesModal] = useState<{ subject: SubjectRecord; grades: GradeRecord[] } | null>(null);

    const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 4000); };

    const load = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const [e, a] = await Promise.all([
                Subjects.getSubjects({ userId: user.id }),
                Subjects.getAvailableSubjects({ year: user.year, semester: user.semester, studentId: user.id }),
            ]);
            setEnrolled(e.subjects);
            setAvailable(a.subjects);
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
        finally { setLoading(false); }
    };

    useEffect(() => { load(); }, [user]);

    const handleEnroll = async (s: SubjectRecord) => {
        if (!user) return;
        setEnrolling(s.id);
        try {
            await Subjects.enrollSubject({ subjectId: s.id, studentId: user.id });
            setEnrolled(prev => [...prev, { ...s, enrolled: true }]);
            setAvailable(prev => prev.map(x => x.id === s.id ? { ...x, enrolled: true } : x));
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
        finally { setEnrolling(null); }
    };

    const handleUnenroll = async (s: SubjectRecord) => {
        if (!user) return;
        try {
            await Subjects.unenrollSubject({ subjectId: s.id, studentId: user.id });
            setEnrolled(prev => prev.filter(x => x.id !== s.id));
            setAvailable(prev => prev.map(x => x.id === s.id ? { ...x, enrolled: false } : x));
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
    };

    const openGrades = async (s: SubjectRecord) => {
        if (!user) return;
        try {
            const { grades } = await Subjects.getGrades({ subjectId: s.id });
            const myGrades = grades.filter(g => g.studentId === user.id);
            setGradesModal({ subject: s, grades: myGrades });
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
    };

    return (
        <div className="flex flex-col h-full bg-[#F8F7FF]">
            {toast && <Toast msg={toast} />}

            {/* Header */}
            <div className="px-5 pt-3 pb-5"
                style={{ background: 'linear-gradient(145deg,#1E1B4B 0%,#4F46E5 100%)', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
                <div className="flex items-center justify-between mb-3">
                    <div>
                        <h1 className="text-white text-base font-bold">Materii</h1>
                        <p className="text-white/60 text-xs">Anul {user?.year} · Semestrul {user?.semester}</p>
                    </div>
                </div>
                <div className="flex gap-1 rounded-xl p-1" style={{ background: 'rgba(255,255,255,0.12)' }}>
                    {(['enrolled', 'browse'] as const).map(t => (
                        <button key={t} onClick={() => setTab(t)}
                            className="flex-1 rounded-lg py-1.5 text-xs font-semibold transition-all"
                            style={{ background: tab === t ? 'white' : 'transparent', color: tab === t ? '#7C3AED' : 'rgba(255,255,255,0.7)' }}>
                            {t === 'enrolled' ? `Înscrise (${enrolled.length})` : 'Descoperă'}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6" style={{ scrollbarWidth: 'none' }}>
                {loading ? (
                    <div className="flex justify-center py-12">
                        <div className="rounded-full w-6 h-6 border-2 border-violet-300 border-t-violet-600 animate-spin" />
                    </div>
                ) : tab === 'enrolled' ? (
                    enrolled.length === 0 ? (
                        <div className="flex flex-col items-center py-16 gap-3">
                            <div className="flex items-center justify-center rounded-full" style={{ width: 64, height: 64, background: '#EDE9FE' }}>
                                <BookOpen size={28} color="#7C3AED" />
                            </div>
                            <p className="text-gray-500 text-sm font-medium">Nu ești înscris la nicio materie</p>
                            <p className="text-gray-400 text-xs text-center px-8">Accesează tab-ul Descoperă pentru a te înscrie</p>
                            <button onClick={() => setTab('browse')}
                                className="mt-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white" style={{ background: '#7C3AED' }}>
                                Descoperă materii
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {enrolled.map(s => (
                                <div key={s.id} className="bg-white rounded-2xl px-4 py-3"
                                    style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)', borderLeft: `3px solid ${s.color}` }}>
                                    <div className="flex items-center gap-3">
                                        <SubjectBadge s={s} />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[#1E1B4B] text-sm font-semibold truncate">{s.name}</p>
                                            <p className="text-gray-400 text-[10px]">Anul {s.year} · Sem. {s.semester}</p>
                                        </div>
                                        <button onClick={() => handleUnenroll(s)}
                                            className="p-1.5 rounded-lg"
                                            style={{ background: '#FEF2F2' }}>
                                            <X size={14} color="#EF4444" />
                                        </button>
                                    </div>
                                    <button onClick={() => openGrades(s)}
                                        className="mt-2.5 flex items-center gap-2 w-full rounded-xl px-3 py-2"
                                        style={{ background: s.bg }}>
                                        <Star size={13} style={{ color: s.color }} />
                                        <span className="text-xs font-medium flex-1 text-left" style={{ color: s.color }}>
                                            Vezi notele mele
                                        </span>
                                        <ChevronRight size={13} style={{ color: s.color }} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )
                ) : (
                    available.length === 0 ? (
                        <div className="flex flex-col items-center py-16 gap-3">
                            <p className="text-gray-500 text-sm font-medium">Nicio materie disponibilă</p>
                            <p className="text-gray-400 text-xs text-center px-8">Niciun profesor nu a creat materii pentru anul {user?.year}, semestrul {user?.semester}</p>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {available.map(s => (
                                <div key={s.id} className="flex items-center gap-3 bg-white rounded-2xl px-4 py-3"
                                    style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)', borderLeft: `3px solid ${s.color}`, opacity: s.enrolled ? 0.7 : 1 }}>
                                    <SubjectBadge s={s} />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[#1E1B4B] text-sm font-semibold truncate">{s.name}</p>
                                        <p className="text-gray-400 text-[10px]">Anul {s.year} · Sem. {s.semester}</p>
                                    </div>
                                    {s.enrolled ? (
                                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-full" style={{ background: '#ECFDF5' }}>
                                            <Check size={12} color="#059669" />
                                            <span className="text-[10px] font-semibold" style={{ color: '#059669' }}>Înscris</span>
                                        </div>
                                    ) : (
                                        <button onClick={() => handleEnroll(s)} disabled={enrolling === s.id}
                                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-white disabled:opacity-50"
                                            style={{ background: '#7C3AED' }}>
                                            <Plus size={11} color="white" />
                                            Înscrie-te
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )
                )}
            </div>
            {/* Grades modal */}
            {gradesModal && (
                <div className="fixed inset-0 z-40 flex items-end" style={{ background: 'rgba(0,0,0,0.4)' }}
                    onClick={() => setGradesModal(null)}>
                    <div className="w-full bg-white rounded-t-3xl p-6 space-y-4 max-h-[70vh] flex flex-col"
                        onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between shrink-0">
                            <div>
                                <p className="text-[#1E1B4B] text-sm font-bold">{gradesModal.subject.name}</p>
                                <p className="text-gray-400 text-xs">Notele mele</p>
                            </div>
                            <button onClick={() => setGradesModal(null)}><X size={18} color="#9CA3AF" /></button>
                        </div>
                        <div className="overflow-y-auto space-y-2" style={{ scrollbarWidth: 'none' }}>
                            {gradesModal.grades.length === 0 ? (
                                <div className="flex flex-col items-center py-12 gap-3">
                                    <div className="w-14 h-14 rounded-full flex items-center justify-center"
                                        style={{ background: gradesModal.subject.bg }}>
                                        <Star size={24} style={{ color: gradesModal.subject.color }} />
                                    </div>
                                    <p className="text-gray-500 text-sm font-medium">Nicio notă acordată</p>
                                    <p className="text-gray-400 text-xs text-center px-6">Profesorul nu a acordat note pentru această materie.</p>
                                </div>
                            ) : gradesModal.grades.map(g => (
                                <div key={g.id} className="flex items-center gap-3 rounded-2xl px-4 py-3"
                                    style={{ background: gradesModal.subject.bg }}>
                                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                                        style={{ background: gradesModal.subject.color }}>
                                        <span className="text-white text-base font-bold">
                                            {g.value % 1 === 0 ? g.value : g.value.toFixed(1)}
                                        </span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold" style={{ color: gradesModal.subject.color }}>
                                            {g.label || 'Notă'}
                                        </p>
                                        <p className="text-[10px] text-gray-400">
                                            {new Date(g.gradedAt).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' })}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ── Router ─────────────────────────────────────────────────────────────────────

export function SubjectsScreen() {
    const { isTeacher } = useAuth();
    return isTeacher ? <TeacherSubjectsScreen /> : <StudentSubjectsScreen />;
}
