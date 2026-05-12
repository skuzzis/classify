import { useState, useEffect, useRef } from 'react';
import { Plus, X, ChevronLeft, ChevronRight, Trash2, Clock, MapPin, User } from 'lucide-react';
import { Schedule, ScheduleEntryRecord, DAYS, DAYS_SHORT, timeToMinutes, dateToISOWeek, entryVisibleThisWeek } from '../../lib/schedule';
import { Subjects, SubjectRecord } from '../../lib/subjects';
import { useAuth } from '../../context/AuthContext';

type View = 'day' | 'week' | 'month';

const HOUR_START = 7;
const HOUR_END = 22;
const HOURS = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => i + HOUR_START);
const HOUR_HEIGHT = 60; // px per hour

function todayDow(): number {
    const d = new Date().getDay();
    return d === 0 ? 6 : d - 1;
}

function getWeekDates(referenceDate: Date): Date[] {
    const d = new Date(referenceDate);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return Array.from({ length: 7 }, (_, i) => {
        const dd = new Date(d);
        dd.setDate(d.getDate() + i);
        return dd;
    });
}

function fmtMonthTitle(year: number, month: number): string {
    return new Date(year, month, 1).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' });
}

function daysInMonth(year: number, month: number) {
    return new Date(year, month + 1, 0).getDate();
}

function firstDowOfMonth(year: number, month: number) {
    const d = new Date(year, month, 1).getDay();
    return d === 0 ? 6 : d - 1;
}

type EntryFormState = {
    subjectId: number;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room: string;
    professor: string;
    recurrence: 'weekly' | 'biweekly';
    weekParity: number;
};

const DEFAULT_FORM: EntryFormState = {
    subjectId: 0,
    dayOfWeek: 0,
    startTime: '08:00',
    endTime: '10:00',
    room: '',
    professor: '',
    recurrence: 'weekly',
    weekParity: 0,
};

export function ScheduleScreen() {
    const { user, isTeacher } = useAuth();
    const [view, setView] = useState<View>('week');
    const [entries, setEntries] = useState<ScheduleEntryRecord[]>([]);
    const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeDow, setActiveDow] = useState(todayDow());
    const [weekRef, setWeekRef] = useState(new Date());
    const [monthYear, setMonthYear] = useState(() => {
        const now = new Date();
        return { year: now.getFullYear(), month: now.getMonth() };
    });
    const [showForm, setShowForm] = useState(false);
    const [editTarget, setEditTarget] = useState<ScheduleEntryRecord | null>(null);
    const [form, setForm] = useState<EntryFormState>(DEFAULT_FORM);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState<string | null>(null);

    const showToast = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast(null), 3500);
    };

    const load = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const [{ entries: list }, { subjects: subs }] = await Promise.all([
                Schedule.getEntries({ userId: user.id }),
                isTeacher
                    ? Subjects.getTeacherSubjects({ teacherId: user.id })
                    : Subjects.getSubjects({ userId: user.id }),
            ]);
            setEntries(list);
            setSubjects(subs);
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [user]);

    const openCreate = (dow?: number) => {
        setEditTarget(null);
        setForm({ ...DEFAULT_FORM, dayOfWeek: dow ?? activeDow });
        setShowForm(true);
    };

    const openEdit = (e: ScheduleEntryRecord) => {
        setEditTarget(e);
        setForm({
            subjectId: e.subjectId,
            dayOfWeek: Number(e.dayOfWeek),
            startTime: e.startTime,
            endTime: e.endTime,
            room: e.room,
            professor: e.professor,
            recurrence: e.recurrence ?? 'weekly',
            weekParity: e.weekParity ?? 0,
        });
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!user) return;
        const sub = subjects.find(s => s.id === form.subjectId);
        setSaving(true);
        try {
            if (editTarget) {
                const updated = await Schedule.updateEntry({
                    id: editTarget.id, userId: user.id,
                    subjectId: form.subjectId,
                    subjectName: sub?.name ?? '',
                    subjectColor: sub?.color ?? '#7C3AED',
                    subjectBg: sub?.bg ?? '#EDE9FE',
                    dayOfWeek: form.dayOfWeek,
                    startTime: form.startTime,
                    endTime: form.endTime,
                    room: form.room,
                    professor: form.professor,
                    recurrence: form.recurrence,
                    weekParity: form.recurrence === 'biweekly' ? form.weekParity : 0,
                });
                setEntries(prev => prev.map(e => e.id === updated.id ? updated : e));
            } else {
                const created = await Schedule.addEntry({
                    userId: user.id,
                    isTeacher,
                    subjectId: form.subjectId,
                    subjectName: sub?.name ?? '',
                    subjectColor: sub?.color ?? '#7C3AED',
                    subjectBg: sub?.bg ?? '#EDE9FE',
                    dayOfWeek: form.dayOfWeek,
                    startTime: form.startTime,
                    endTime: form.endTime,
                    room: form.room,
                    professor: form.professor,
                    recurrence: form.recurrence,
                    weekParity: form.recurrence === 'biweekly' ? form.weekParity : 0,
                });
                setEntries(prev => [...prev, created]);
            }
            setShowForm(false);
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (entry: ScheduleEntryRecord) => {
        if (!user) return;
        try {
            await Schedule.deleteEntry({ id: entry.id, userId: user.id });
            setEntries(prev => prev.filter(e => e.id !== entry.id));
            setShowForm(false);
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        }
    };

    const weekDates = getWeekDates(weekRef);
    const isoWeek = dateToISOWeek(weekRef);
    const today = new Date();

    return (
        <div className="flex flex-col h-full bg-white">
            {toast && (
                <div className="fixed top-4 left-4 right-4 z-50 rounded-2xl px-4 py-3 text-xs text-white font-medium"
                    style={{ background: '#EF4444', boxShadow: '0 4px 24px rgba(0,0,0,0.2)' }}>
                    {toast}
                </div>
            )}

            {/* Top bar */}
            <div className="flex items-center justify-between px-4 pt-4 pb-3 bg-white border-b border-gray-100">
                <div className="flex gap-0.5 rounded-lg p-0.5" style={{ background: '#F3F4F6' }}>
                    {(['day', 'week', 'month'] as View[]).map(v => (
                        <button key={v} onClick={() => setView(v)}
                            className="rounded-md px-3 py-1.5 text-xs font-semibold transition-all"
                            style={{
                                background: view === v ? 'white' : 'transparent',
                                color: view === v ? '#111827' : '#9CA3AF',
                                boxShadow: view === v ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                            }}>
                            {v === 'day' ? 'Zi' : v === 'week' ? 'Săpt.' : 'Lună'}
                        </button>
                    ))}
                </div>

                <button onClick={() => openCreate()}
                    className="flex items-center justify-center w-9 h-9 rounded-full"
                    style={{ background: '#7C3AED' }}>
                    <Plus size={18} color="white" />
                </button>
            </div>

            {/* View-specific header strip */}
            {view === 'day' && (
                <div className="bg-white border-b border-gray-100">
                    <div className="flex items-center justify-between px-4 py-2">
                        <button onClick={() => {
                            const d = new Date(weekRef);
                            d.setDate(d.getDate() - 1);
                            setWeekRef(d);
                            const dow = d.getDay();
                            setActiveDow(dow === 0 ? 6 : dow - 1);
                        }}>
                            <ChevronLeft size={20} color="#6B7280" />
                        </button>
                        <div className="text-center">
                            <p className="text-sm font-semibold text-gray-900">
                                {weekDates[activeDow]?.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' })}
                            </p>
                        </div>
                        <button onClick={() => {
                            const d = new Date(weekRef);
                            d.setDate(d.getDate() + 1);
                            setWeekRef(d);
                            const dow = d.getDay();
                            setActiveDow(dow === 0 ? 6 : dow - 1);
                        }}>
                            <ChevronRight size={20} color="#6B7280" />
                        </button>
                    </div>
                    {/* Mini day strip */}
                    <div className="flex px-2 pb-2 gap-1">
                        {weekDates.map((date, i) => {
                            const isActive = i === activeDow;
                            const isToday = date.toDateString() === today.toDateString();
                            const hasCls = entries.some(e => Number(e.dayOfWeek) === i);
                            return (
                                <button key={i} onClick={() => setActiveDow(i)}
                                    className="flex-1 flex flex-col items-center py-1.5 rounded-lg transition-all">
                                    <span className="text-[10px] font-medium mb-1"
                                        style={{ color: isActive ? '#7C3AED' : '#9CA3AF' }}>
                                        {DAYS_SHORT[i]}
                                    </span>
                                    <div className="w-7 h-7 rounded-full flex items-center justify-center"
                                        style={{ background: isActive ? '#7C3AED' : isToday ? '#F3F0FF' : 'transparent' }}>
                                        <span className="text-xs font-semibold"
                                            style={{ color: isActive ? 'white' : isToday ? '#7C3AED' : '#374151' }}>
                                            {date.getDate()}
                                        </span>
                                    </div>
                                    {hasCls && (
                                        <div className="w-1 h-1 rounded-full mt-1"
                                            style={{ background: isActive ? '#7C3AED' : '#D1D5DB' }} />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {view === 'week' && (
                <div className="bg-white border-b border-gray-100">
                    <div className="flex items-center justify-between px-4 py-2">
                        <button onClick={() => setWeekRef(d => { const nd = new Date(d); nd.setDate(nd.getDate() - 7); return nd; })}>
                            <ChevronLeft size={20} color="#6B7280" />
                        </button>
                        <p className="text-sm font-semibold text-gray-900">
                            {weekDates[0]?.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })} –{' '}
                            {weekDates[6]?.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                        <button onClick={() => setWeekRef(d => { const nd = new Date(d); nd.setDate(nd.getDate() + 7); return nd; })}>
                            <ChevronRight size={20} color="#6B7280" />
                        </button>
                    </div>
                    <div className="flex px-2 pb-2 gap-0.5">
                        {weekDates.map((date, i) => {
                            const isActive = i === activeDow;
                            const isToday = date.toDateString() === today.toDateString();
                            const count = entries.filter(e => Number(e.dayOfWeek) === i && entryVisibleThisWeek(e, isoWeek)).length;
                            return (
                                <button key={i} onClick={() => setActiveDow(i)}
                                    className="flex-1 flex flex-col items-center py-1.5 rounded-lg transition-all">
                                    <span className="text-[10px] font-medium mb-1"
                                        style={{ color: isActive ? '#7C3AED' : '#9CA3AF' }}>
                                        {DAYS_SHORT[i]}
                                    </span>
                                    <div className="w-7 h-7 rounded-full flex items-center justify-center"
                                        style={{ background: isActive ? '#7C3AED' : isToday ? '#F3F0FF' : 'transparent' }}>
                                        <span className="text-xs font-semibold"
                                            style={{ color: isActive ? 'white' : isToday ? '#7C3AED' : '#374151' }}>
                                            {date.getDate()}
                                        </span>
                                    </div>
                                    {count > 0 && (
                                        <div className="w-1 h-1 rounded-full mt-1"
                                            style={{ background: isActive ? '#7C3AED' : '#D1D5DB' }} />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {view === 'month' && (
                <div className="bg-white border-b border-gray-100 px-4 py-3">
                    <div className="flex items-center justify-between">
                        <button onClick={() => setMonthYear(m => {
                            const d = new Date(m.year, m.month - 1, 1);
                            return { year: d.getFullYear(), month: d.getMonth() };
                        })}>
                            <ChevronLeft size={20} color="#6B7280" />
                        </button>
                        <span className="text-sm font-semibold text-gray-900 capitalize">
                            {fmtMonthTitle(monthYear.year, monthYear.month)}
                        </span>
                        <button onClick={() => setMonthYear(m => {
                            const d = new Date(m.year, m.month + 1, 1);
                            return { year: d.getFullYear(), month: d.getMonth() };
                        })}>
                            <ChevronRight size={20} color="#6B7280" />
                        </button>
                    </div>
                </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-hidden">
                {loading ? (
                    <div className="flex justify-center items-center h-full">
                        <div className="rounded-full w-6 h-6 border-2 border-violet-200 border-t-violet-600 animate-spin" />
                    </div>
                ) : view === 'day' ? (
                    <DayView
                        entries={entries.filter(e => Number(e.dayOfWeek) === activeDow && entryVisibleThisWeek(e, isoWeek))}
                        onEdit={openEdit}
                        onAdd={() => openCreate(activeDow)}
                    />
                ) : view === 'week' ? (
                    <WeekView
                        entries={entries}
                        activeDow={activeDow}
                        isoWeek={isoWeek}
                        onEdit={openEdit}
                        onAdd={openCreate}
                    />
                ) : (
                    <MonthView
                        year={monthYear.year}
                        month={monthYear.month}
                        entries={entries}
                        today={today}
                        onDayClick={(dow) => { setActiveDow(dow); setView('day'); }}
                    />
                )}
            </div>

            {/* Form sheet */}
            {showForm && (
                <div className="fixed inset-0 z-40 flex items-end" style={{ background: 'rgba(0,0,0,0.5)' }}
                    onClick={() => setShowForm(false)}>
                    <div className="w-full bg-white rounded-t-3xl max-h-[92dvh] flex flex-col"
                        onClick={e => e.stopPropagation()}>
                        {/* Sheet handle */}
                        <div className="flex justify-center pt-3 pb-1">
                            <div className="w-10 h-1 rounded-full bg-gray-200" />
                        </div>

                        <div className="flex items-center justify-between px-5 py-3">
                            <p className="text-base font-bold text-gray-900">
                                {editTarget ? 'Editează ora' : 'Oră nouă'}
                            </p>
                            <div className="flex items-center gap-3">
                                {editTarget && (
                                    <button onClick={() => handleDelete(editTarget)}
                                        className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-500"
                                        style={{ background: '#FEF2F2' }}>
                                        <Trash2 size={13} />
                                        Șterge
                                    </button>
                                )}
                                <button onClick={() => setShowForm(false)} className="p-1">
                                    <X size={20} color="#9CA3AF" />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto px-5 pb-6 space-y-5" style={{ scrollbarWidth: 'none' }}>
                            {/* Subject */}
                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2.5 block">
                                    Materie
                                </label>
                                <div className="flex gap-2 flex-wrap">
                                    <button onClick={() => setForm(f => ({ ...f, subjectId: 0 }))}
                                        className="rounded-full px-3 py-1.5 text-xs font-medium border transition-all"
                                        style={{
                                            background: form.subjectId === 0 ? '#7C3AED' : 'white',
                                            color: form.subjectId === 0 ? 'white' : '#6B7280',
                                            borderColor: form.subjectId === 0 ? '#7C3AED' : '#E5E7EB',
                                        }}>
                                        Fără materie
                                    </button>
                                    {subjects.map(s => (
                                        <button key={s.id} onClick={() => setForm(f => ({ ...f, subjectId: s.id }))}
                                            className="rounded-full px-3 py-1.5 text-xs font-medium border transition-all"
                                            style={{
                                                background: form.subjectId === s.id ? s.color : 'white',
                                                color: form.subjectId === s.id ? 'white' : s.color,
                                                borderColor: form.subjectId === s.id ? s.color : s.color + '44',
                                            }}>
                                            {s.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Day */}
                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2.5 block">
                                    Ziua
                                </label>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {DAYS.map((d, i) => (
                                        <button key={i} onClick={() => setForm(f => ({ ...f, dayOfWeek: i }))}
                                            className="rounded-xl py-2.5 text-xs font-medium transition-all"
                                            style={{
                                                background: form.dayOfWeek === i ? '#7C3AED' : '#F9FAFB',
                                                color: form.dayOfWeek === i ? 'white' : '#374151',
                                                border: `1px solid ${form.dayOfWeek === i ? '#7C3AED' : '#E5E7EB'}`,
                                            }}>
                                            {d}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Time */}
                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2.5 block">
                                    Interval orar
                                </label>
                                <div className="flex gap-3 items-center">
                                    <div className="flex-1 relative">
                                        <input type="time" value={form.startTime}
                                            onChange={e => setForm(f => ({ ...f, startTime: e.target.value }))}
                                            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-medium outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-200" />
                                    </div>
                                    <span className="text-gray-400 text-sm">—</span>
                                    <div className="flex-1 relative">
                                        <input type="time" value={form.endTime}
                                            onChange={e => setForm(f => ({ ...f, endTime: e.target.value }))}
                                            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-medium outline-none focus:border-violet-400 focus:ring-1 focus:ring-violet-200" />
                                    </div>
                                </div>
                            </div>

                            {/* Room & Professor */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2.5 block">
                                        Sală
                                    </label>
                                    <input value={form.room}
                                        onChange={e => setForm(f => ({ ...f, room: e.target.value }))}
                                        placeholder="ex: A101"
                                        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-violet-400" />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2.5 block">
                                        Profesor
                                    </label>
                                    <input value={form.professor}
                                        onChange={e => setForm(f => ({ ...f, professor: e.target.value }))}
                                        placeholder="ex: Ionescu"
                                        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-violet-400" />
                                </div>
                            </div>

                            {/* Recurrence */}
                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2.5 block">
                                    Recurență
                                </label>
                                <div className="flex gap-2 mb-2">
                                    {(['weekly', 'biweekly'] as const).map(r => (
                                        <button key={r}
                                            onClick={() => setForm(f => ({ ...f, recurrence: r, weekParity: r === 'weekly' ? 0 : (f.weekParity || 1) }))}
                                            className="flex-1 rounded-xl py-2.5 text-xs font-medium border transition-all"
                                            style={{
                                                background: form.recurrence === r ? '#7C3AED' : '#F9FAFB',
                                                color: form.recurrence === r ? 'white' : '#374151',
                                                borderColor: form.recurrence === r ? '#7C3AED' : '#E5E7EB',
                                            }}>
                                            {r === 'weekly' ? 'Săptămânal' : 'La 2 săptămâni'}
                                        </button>
                                    ))}
                                </div>
                                {form.recurrence === 'biweekly' && (
                                    <div className="flex gap-2">
                                        {([1, 2] as const).map(p => (
                                            <button key={p} onClick={() => setForm(f => ({ ...f, weekParity: p }))}
                                                className="flex-1 rounded-xl py-2.5 text-xs font-medium border transition-all"
                                                style={{
                                                    background: form.weekParity === p ? '#F3F0FF' : '#F9FAFB',
                                                    color: form.weekParity === p ? '#7C3AED' : '#6B7280',
                                                    borderColor: form.weekParity === p ? '#7C3AED' : '#E5E7EB',
                                                    fontWeight: form.weekParity === p ? 600 : 400,
                                                }}>
                                                {p === 1 ? 'Săpt. impare' : 'Săpt. pare'}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <button onClick={handleSave}
                                disabled={saving || !form.startTime || !form.endTime}
                                className="w-full rounded-2xl py-3.5 text-sm font-bold text-white disabled:opacity-50 transition-all"
                                style={{ background: '#7C3AED' }}>
                                {saving ? 'Se salvează...' : editTarget ? 'Salvează modificările' : 'Adaugă ora'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function DayView({ entries, onEdit, onAdd }: {
    entries: ScheduleEntryRecord[];
    onEdit: (e: ScheduleEntryRecord) => void;
    onAdd: () => void;
}) {
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // scroll to 7am on mount
        if (scrollRef.current) {
            scrollRef.current.scrollTop = 0;
        }
    }, []);

    // Build positioned events
    const positioned = entries.map(e => {
        const start = timeToMinutes(e.startTime);
        const end = timeToMinutes(e.endTime);
        const top = ((start - HOUR_START * 60) / 60) * HOUR_HEIGHT;
        const height = Math.max(((end - start) / 60) * HOUR_HEIGHT, 28);
        return { entry: e, top, height };
    });

    return (
        <div ref={scrollRef} className="overflow-y-auto h-full" style={{ scrollbarWidth: 'none' }}>
            <div className="relative" style={{ height: `${HOURS.length * HOUR_HEIGHT + 32}px`, paddingTop: 16 }}>
                {/* Hour lines */}
                {HOURS.map(h => (
                    <div key={h} className="absolute left-0 right-0 flex"
                        style={{ top: 16 + (h - HOUR_START) * HOUR_HEIGHT }}>
                        <div className="shrink-0 text-right pr-3 -mt-2" style={{ width: 52 }}>
                            <span className="text-[11px] font-medium" style={{ color: '#9CA3AF' }}>
                                {h.toString().padStart(2, '0')}:00
                            </span>
                        </div>
                        <div className="flex-1" style={{ borderTop: '1px solid #F3F4F6' }} />
                    </div>
                ))}

                {/* Events */}
                <div className="absolute inset-0" style={{ left: 52, right: 0, top: 16 }}>
                    {positioned.map(({ entry: e, top, height }) => (
                        <button key={e.id} onClick={() => onEdit(e)}
                            className="absolute left-2 right-2 rounded-lg overflow-hidden text-left"
                            style={{
                                top,
                                height,
                                background: e.subjectBg || '#EDE9FE',
                                borderLeft: `3px solid ${e.subjectColor || '#7C3AED'}`,
                            }}>
                            <div className="px-2 py-1 h-full flex flex-col justify-center">
                                <p className="text-xs font-bold leading-tight truncate"
                                    style={{ color: e.subjectColor || '#7C3AED' }}>
                                    {e.subjectName || 'Fără materie'}
                                </p>
                                {height >= 40 && (
                                    <p className="text-[10px] leading-tight mt-0.5 truncate"
                                        style={{ color: (e.subjectColor || '#7C3AED') + 'BB' }}>
                                        {e.startTime}–{e.endTime}
                                        {e.room ? ` · ${e.room}` : ''}
                                    </p>
                                )}
                            </div>
                        </button>
                    ))}

                    {entries.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-48 mt-8">
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3"
                                style={{ background: '#F3F0FF' }}>
                                <Clock size={22} color="#7C3AED" />
                            </div>
                            <p className="text-sm font-medium text-gray-500 mb-1">Nicio oră programată</p>
                            <p className="text-xs text-gray-400 mb-4">Adaugă prima oră pentru această zi</p>
                            <button onClick={onAdd}
                                className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                                style={{ background: '#7C3AED' }}>
                                <Plus size={13} />
                                Adaugă oră
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function WeekView({ entries, activeDow, isoWeek, onEdit, onAdd }: {
    entries: ScheduleEntryRecord[];
    activeDow: number;
    isoWeek: number;
    onEdit: (e: ScheduleEntryRecord) => void;
    onAdd: (dow: number) => void;
}) {
    const visible = entries.filter(e => entryVisibleThisWeek(e, isoWeek));
    const dayEntries = visible
        .filter(e => Number(e.dayOfWeek) === activeDow)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));

    return (
        <div className="overflow-y-auto h-full" style={{ scrollbarWidth: 'none' }}>
            <div className="px-4 pt-4 pb-6">
                {dayEntries.length === 0 ? (
                    <div className="flex flex-col items-center py-16">
                        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3"
                            style={{ background: '#F3F0FF' }}>
                            <Clock size={22} color="#7C3AED" />
                        </div>
                        <p className="text-sm font-medium text-gray-500 mb-1">Nicio oră {DAYS[activeDow]}</p>
                        <p className="text-xs text-gray-400 mb-4">Apasă + pentru a adăuga</p>
                        <button onClick={() => onAdd(activeDow)}
                            className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                            style={{ background: '#7C3AED' }}>
                            <Plus size={13} />
                            Adaugă oră
                        </button>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {dayEntries.map(e => <EventCard key={e.id} entry={e} onEdit={onEdit} />)}
                    </div>
                )}
            </div>
        </div>
    );
}

function MonthView({ year, month, entries, today, onDayClick }: {
    year: number;
    month: number;
    entries: ScheduleEntryRecord[];
    today: Date;
    onDayClick: (dow: number) => void;
}) {
    const days = daysInMonth(year, month);
    const firstDow = firstDowOfMonth(year, month);
    const cells: (number | null)[] = [
        ...Array.from({ length: firstDow }, () => null),
        ...Array.from({ length: days }, (_, i) => i + 1),
    ];

    // Get all unique entries per day-of-week for coloring dots
    const entriesByDow = new Map<number, ScheduleEntryRecord[]>();
    entries.forEach(e => {
        const d = Number(e.dayOfWeek);
        if (!entriesByDow.has(d)) entriesByDow.set(d, []);
        entriesByDow.get(d)!.push(e);
    });

    return (
        <div className="overflow-y-auto h-full" style={{ scrollbarWidth: 'none' }}>
            <div className="px-4 pt-4 pb-6">
                {/* Day labels */}
                <div className="grid grid-cols-7 mb-1">
                    {DAYS_SHORT.map(d => (
                        <div key={d} className="text-center py-1">
                            <span className="text-[11px] font-semibold text-gray-400">{d}</span>
                        </div>
                    ))}
                </div>

                {/* Calendar grid */}
                <div className="grid grid-cols-7 gap-y-1">
                    {cells.map((day, idx) => {
                        if (!day) return <div key={`e-${idx}`} />;
                        const dow = (firstDow + day - 1) % 7;
                        const dayEnts = entriesByDow.get(dow) ?? [];
                        const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;
                        return (
                            <button key={day} onClick={() => onDayClick(dow)}
                                className="flex flex-col items-center py-1.5">
                                <div className="w-8 h-8 rounded-full flex items-center justify-center"
                                    style={{ background: isToday ? '#7C3AED' : 'transparent' }}>
                                    <span className="text-xs font-semibold"
                                        style={{ color: isToday ? 'white' : '#374151' }}>
                                        {day}
                                    </span>
                                </div>
                                <div className="flex gap-0.5 mt-0.5 h-1.5">
                                    {dayEnts.slice(0, 3).map((e, i) => (
                                        <div key={i} className="w-1 h-1 rounded-full"
                                            style={{ background: e.subjectColor || '#7C3AED' }} />
                                    ))}
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Week list below calendar */}
                <div className="mt-6">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Orar săptămânal</p>
                    {DAYS.map((day, i) => {
                        const dayEnt = (entriesByDow.get(i) ?? [])
                            .sort((a, b) => a.startTime.localeCompare(b.startTime));
                        if (dayEnt.length === 0) return null;
                        return (
                            <div key={i} className="mb-4">
                                <p className="text-xs font-semibold text-gray-700 mb-2">{day}</p>
                                <div className="space-y-2">
                                    {dayEnt.map(e => (
                                        <div key={e.id}
                                            className="flex items-center gap-3 rounded-xl px-3 py-2.5"
                                            style={{ background: e.subjectBg || '#F3F0FF' }}>
                                            <div className="w-1 self-stretch rounded-full shrink-0"
                                                style={{ background: e.subjectColor || '#7C3AED' }} />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-bold truncate"
                                                    style={{ color: e.subjectColor || '#7C3AED' }}>
                                                    {e.subjectName || 'Fără materie'}
                                                </p>
                                                <p className="text-[10px] mt-0.5"
                                                    style={{ color: (e.subjectColor || '#7C3AED') + '99' }}>
                                                    {e.startTime}–{e.endTime}
                                                    {e.room ? ` · ${e.room}` : ''}
                                                </p>
                                            </div>
                                            {e.recurrence === 'biweekly' && (
                                                <span className="text-[9px] font-semibold rounded-full px-1.5 py-0.5 shrink-0"
                                                    style={{ background: e.subjectColor + '22', color: e.subjectColor }}>
                                                    {e.weekParity === 1 ? 'Imp.' : 'Par.'}
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                    {entries.length === 0 && (
                        <p className="text-xs text-gray-400 text-center py-8">Niciun orar adăugat</p>
                    )}
                </div>
            </div>
        </div>
    );
}

function EventCard({ entry: e, onEdit }: { entry: ScheduleEntryRecord; onEdit: (e: ScheduleEntryRecord) => void }) {
    return (
        <button onClick={() => onEdit(e)} className="w-full text-left">
            <div className="rounded-2xl overflow-hidden"
                style={{
                    background: 'white',
                    boxShadow: '0 1px 6px rgba(0,0,0,0.06), 0 0 0 1px rgba(0,0,0,0.04)',
                }}>
                {/* Color bar */}
                <div className="h-1 w-full" style={{ background: e.subjectColor || '#7C3AED' }} />
                <div className="px-4 py-3">
                    <div className="flex items-start gap-3">
                        <div className="shrink-0 text-center pt-0.5">
                            <p className="text-[10px] font-semibold" style={{ color: e.subjectColor || '#7C3AED' }}>
                                {e.startTime}
                            </p>
                            <div className="w-px h-4 mx-auto my-0.5" style={{ background: e.subjectColor + '44' }} />
                            <p className="text-[10px] font-semibold" style={{ color: (e.subjectColor || '#7C3AED') + '88' }}>
                                {e.endTime}
                            </p>
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-gray-900 leading-tight truncate">
                                {e.subjectName || 'Fără materie'}
                            </p>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5">
                                {e.room && (
                                    <span className="flex items-center gap-1 text-[11px] text-gray-500">
                                        <MapPin size={10} />
                                        {e.room}
                                    </span>
                                )}
                                {e.professor && (
                                    <span className="flex items-center gap-1 text-[11px] text-gray-500">
                                        <User size={10} />
                                        {e.professor}
                                    </span>
                                )}
                                {e.recurrence === 'biweekly' && (
                                    <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full"
                                        style={{ background: e.subjectBg || '#EDE9FE', color: e.subjectColor || '#7C3AED' }}>
                                        {e.weekParity === 1 ? 'Săpt. impare' : 'Săpt. pare'}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </button>
    );
}
