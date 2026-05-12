import { useState, useEffect, useRef, useCallback } from 'react';
import {
    Search, Bookmark, X, Clock, PenLine, Trash2, Mic, MicOff, Play, Pause, Square,
} from 'lucide-react';
import { NoteCanvas, Stroke } from '../NoteCanvas';
import { Notes, NoteRecord } from '../../lib/notes';
import { Recordings, RecordingRecord, fmtDuration } from '../../lib/recordings';
import { Subjects, SubjectRecord } from '../../lib/subjects';
import { useAuth } from '../../context/AuthContext';
import { tryAwardBadge } from '../../lib/badges';

function parseTags(raw: string): string[] {
    try { return JSON.parse(raw) as string[]; } catch { return []; }
}

function parseStrokes(raw: string): Stroke[] {
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(s => s && Array.isArray(s.points));
    } catch { return []; }
}

function fmtDate(ts: number): string {
    const d = new Date(ts);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'acum';
    if (diffMin < 60) return `${diffMin}m`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `${diffH}h`;
    if (diffH < 48) return 'ieri';
    return d.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' });
}

type CreateMeta = { subject: string; subjectColor: string; subjectBg: string; tags: string[] };

export function NotesScreen() {
    const { user, isTeacher } = useAuth();
    const [screenTab, setScreenTab] = useState<'notes' | 'recordings'>('notes');
    const [notes, setNotes] = useState<NoteRecord[]>([]);
    const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [activeSubjectId, setActiveSubjectId] = useState<number | null>(null);
    const [expandedNote, setExpandedNote] = useState<NoteRecord | null>(null);
    const [canvasNote, setCanvasNote] = useState<{ note?: NoteRecord; meta: CreateMeta } | null>(null);
    const [showNewMeta, setShowNewMeta] = useState(false);
    const [newSubjectId, setNewSubjectId] = useState<number>(0);
    const [newTags, setNewTags] = useState('');
    const [toast, setToast] = useState<string | null>(null);

    const load = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const [{ notes: list }, { subjects: subs }] = await Promise.all([
                Notes.getNotes({ userId: user.id }),
                isTeacher
                    ? Subjects.getTeacherSubjects({ teacherId: user.id })
                    : Subjects.getSubjects({ userId: user.id }),
            ]);
            setNotes(list);
            setSubjects(subs);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [user]);

    const filtered = notes.filter(n => {
        const sub = subjects.find(s => s.name === n.subject);
        const matchSub = activeSubjectId === null || (sub ? sub.id === activeSubjectId : false);
        const matchSearch = n.title.toLowerCase().includes(search.toLowerCase());
        return matchSub && matchSearch;
    });

    const handleSave = async (rawTitle: string, strokes: Stroke[], virtualHeight: number) => {
        if (!user || !canvasNote) return;
        const { note, meta } = canvasNote;
        const title = rawTitle.trim() || 'Notiță nouă';
        const strokesJson = JSON.stringify(strokes);

        try {
            if (note) {
                const updated = await Notes.updateNote({
                    id: note.id, userId: user.id, title, strokesJson, virtualHeight,
                    subject: meta.subject, subjectColor: meta.subjectColor,
                    subjectBg: meta.subjectBg, tags: JSON.stringify(meta.tags),
                });
                setNotes(prev => prev.map(n => n.id === updated.id ? updated : n));
                if (expandedNote?.id === updated.id) setExpandedNote(updated);
            } else {
                const created = await Notes.createNote({
                    userId: user.id, title, strokesJson, virtualHeight,
                    subject: meta.subject, subjectColor: meta.subjectColor,
                    subjectBg: meta.subjectBg, tags: JSON.stringify(meta.tags),
                });
                setNotes(prev => [created, ...prev]);
                tryAwardBadge(user.id, 'first_note');
            }
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            setToast(msg);
            setTimeout(() => setToast(null), 5000);
        }
        setCanvasNote(null);
    };

    const handleDelete = async (id: number) => {
        if (!user) return;
        await Notes.deleteNote({ id, userId: user.id });
        setNotes(prev => prev.filter(n => n.id !== id));
        setExpandedNote(null);
    };

    const toggleBookmark = async (note: NoteRecord) => {
        if (!user) return;
        const updated = await Notes.updateNote({ id: note.id, userId: user.id, bookmarked: !note.bookmarked });
        setNotes(prev => prev.map(n => n.id === updated.id ? updated : n));
        setExpandedNote(prev => prev?.id === updated.id ? updated : prev);
    };

    const openNewCanvas = () => {
        const sub = subjects.find(s => s.id === newSubjectId);
        const tags = newTags.split(',').map(t => t.trim()).filter(Boolean);
        setCanvasNote({
            meta: {
                subject: sub?.name ?? '',
                subjectColor: sub?.color ?? '#7C3AED',
                subjectBg: sub?.bg ?? '#EDE9FE',
                tags,
            }
        });
        setShowNewMeta(false);
        setNewTags('');
    };

    if (canvasNote) {
        const { note } = canvasNote;
        return (
            <NoteCanvas
                initialTitle={note?.title}
                initialStrokes={note ? parseStrokes(note.strokesJson) : []}
                initialVirtualHeight={note?.virtualHeight ?? 0}
                onSave={handleSave}
                onDiscard={() => setCanvasNote(null)}
            />
        );
    }

    if (expandedNote) {
        const strokes = parseStrokes(expandedNote.strokesJson);
        const tags = parseTags(expandedNote.tags);

        return (
            <div className="flex flex-col h-full" style={{ background: '#FAFAF8' }}>
                <div className="px-5 pt-3 pb-5"
                    style={{ background: expandedNote.subjectColor, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
                    <div className="flex items-center justify-between mb-3">
                        <button onClick={() => setExpandedNote(null)}
                            className="flex items-center justify-center rounded-full bg-white/20"
                            style={{ width: 32, height: 32 }}>
                            <X size={16} color="white" />
                        </button>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setCanvasNote({ note: expandedNote, meta: { subject: expandedNote.subject, subjectColor: expandedNote.subjectColor, subjectBg: expandedNote.subjectBg, tags: parseTags(expandedNote.tags) } })}
                                className="flex items-center justify-center rounded-full bg-white/20"
                                style={{ width: 32, height: 32 }}>
                                <PenLine size={14} color="white" />
                            </button>
                            <button onClick={() => toggleBookmark(expandedNote)}
                                className="flex items-center justify-center rounded-full bg-white/20"
                                style={{ width: 32, height: 32 }}>
                                <Bookmark size={14} fill={expandedNote.bookmarked ? 'white' : 'none'} color="white" />
                            </button>
                            <button onClick={() => handleDelete(expandedNote.id)}
                                className="flex items-center justify-center rounded-full bg-white/20"
                                style={{ width: 32, height: 32 }}>
                                <Trash2 size={14} color="white" />
                            </button>
                        </div>
                    </div>
                    {expandedNote.subject && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white inline-block font-semibold">
                            {expandedNote.subject}
                        </span>
                    )}
                    <h1 className="text-white text-sm mt-2 leading-snug font-bold">{expandedNote.title}</h1>
                    <p className="text-white/60 text-[10px] mt-1.5 flex items-center gap-1">
                        <Clock size={9} /> {fmtDate(expandedNote.updatedAt)}
                    </p>
                </div>

                <div className="flex-1 overflow-hidden">
                    <StrokeViewer strokes={strokes} virtualHeight={expandedNote.virtualHeight ?? 0} />
                </div>

                {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 px-5 py-3">
                        {tags.map(tag => (
                            <span key={tag} className="text-[10px] px-2.5 py-1 rounded-full font-medium"
                                style={{ background: expandedNote.subjectBg, color: expandedNote.subjectColor }}>
                                #{tag}
                            </span>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-[#F8F7FF]">
            {toast && (
                <div className="fixed bottom-24 left-4 right-4 z-50 rounded-2xl px-4 py-3 text-xs text-white font-medium"
                    style={{ background: '#EF4444', boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
                    {toast}
                </div>
            )}
            {/* Header */}
            <div className="bg-white px-5 pt-3 pb-4" style={{ boxShadow: '0 1px 0 #F0EDFF' }}>
                <div className="flex items-center justify-between mb-3">
                    <div className="flex gap-1 rounded-xl p-1" style={{ background: '#F3F0FF' }}>
                        {(['notes', 'recordings'] as const).map(tab => (
                            <button key={tab} onClick={() => setScreenTab(tab)}
                                className="rounded-lg px-3 py-1 text-xs font-semibold transition-all"
                                style={{
                                    background: screenTab === tab ? '#7C3AED' : 'transparent',
                                    color: screenTab === tab ? 'white' : '#7C3AED',
                                }}>
                                {tab === 'notes' ? 'Notițe' : 'Înregistrări'}
                            </button>
                        ))}
                    </div>
                    {screenTab === 'notes' ? (
                        <button onClick={() => setShowNewMeta(true)}
                            className="flex items-center gap-1.5 rounded-xl px-3 py-1.5"
                            style={{ background: '#7C3AED' }}>
                            <PenLine size={13} color="white" />
                            <span className="text-white text-xs font-semibold">Nouă</span>
                        </button>
                    ) : null}
                </div>
                {screenTab === 'notes' && (
                    <div className="flex items-center gap-2 rounded-2xl bg-[#F8F7FF] px-3 py-2">
                        <Search size={14} color="#9CA3AF" />
                        <input value={search} onChange={e => setSearch(e.target.value)}
                            placeholder="Caută notițe..."
                            className="flex-1 text-xs bg-transparent text-gray-700 placeholder-gray-400 outline-none" />
                    </div>
                )}
            </div>

            {/* New note meta sheet */}
            {showNewMeta && (
                <div className="fixed inset-0 z-40 flex items-end" style={{ background: 'rgba(0,0,0,0.4)' }}
                    onClick={() => setShowNewMeta(false)}>
                    <div className="w-full bg-white rounded-t-3xl p-6 space-y-4"
                        onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <p className="text-[#1E1B4B] text-sm font-bold">Notiță nouă</p>
                            <button onClick={() => setShowNewMeta(false)}><X size={18} color="#9CA3AF" /></button>
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-[#1E1B4B] mb-2 block">Materie</label>
                            <div className="flex gap-2 flex-wrap">
                                <button onClick={() => setNewSubjectId(0)}
                                    className="rounded-full px-3 py-1.5 text-xs transition-all"
                                    style={{
                                        background: newSubjectId === 0 ? '#7C3AED' : '#F3F4F6',
                                        color: newSubjectId === 0 ? 'white' : '#6B7280',
                                        fontWeight: newSubjectId === 0 ? 600 : 400,
                                    }}>
                                    Niciuna
                                </button>
                                {subjects.map(s => (
                                    <button key={s.id} onClick={() => setNewSubjectId(s.id)}
                                        className="rounded-full px-3 py-1.5 text-xs transition-all"
                                        style={{
                                            background: newSubjectId === s.id ? s.color : s.bg,
                                            color: newSubjectId === s.id ? 'white' : s.color,
                                            fontWeight: newSubjectId === s.id ? 600 : 400,
                                        }}>
                                        {s.abbreviation || s.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Tag-uri (separate prin virgulă)</label>
                            <input value={newTags} onChange={e => setNewTags(e.target.value)}
                                placeholder="ex: arbori, recursivitate"
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-indigo-400" />
                        </div>

                        <button onClick={openNewCanvas}
                            className="w-full rounded-xl py-3 text-sm font-semibold text-white"
                            style={{ background: '#7C3AED' }}>
                            Deschide canvas
                        </button>
                    </div>
                </div>
            )}

            {screenTab === 'recordings' ? (
                <RecordingsView subjects={subjects} />
            ) : (
                <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6" style={{ scrollbarWidth: 'none' }}>
                    {/* Subject tabs */}
                    <div className="flex gap-2 overflow-x-auto pb-3" style={{ scrollbarWidth: 'none' }}>
                        <button onClick={() => setActiveSubjectId(null)}
                            className="shrink-0 rounded-full px-3 py-1.5 text-xs transition-all"
                            style={{
                                background: activeSubjectId === null ? '#7C3AED' : 'white',
                                color: activeSubjectId === null ? 'white' : '#6B7280',
                                fontWeight: activeSubjectId === null ? 600 : 400,
                                boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                            }}>
                            Toate
                        </button>
                        {subjects.map(s => (
                            <button key={s.id} onClick={() => setActiveSubjectId(s.id)}
                                className="shrink-0 rounded-full px-3 py-1.5 text-xs transition-all"
                                style={{
                                    background: activeSubjectId === s.id ? s.color : 'white',
                                    color: activeSubjectId === s.id ? 'white' : '#6B7280',
                                    fontWeight: activeSubjectId === s.id ? 600 : 400,
                                    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                                }}>
                                {s.abbreviation || s.name}
                            </button>
                        ))}
                    </div>

                    {loading ? (
                        <div className="flex justify-center py-12">
                            <div className="rounded-full w-6 h-6 border-2 border-violet-300 border-t-violet-600 animate-spin" />
                        </div>
                    ) : (
                        <>
                            <p className="text-gray-400 text-xs mb-3">
                                {filtered.length} {filtered.length === 1 ? 'notiță' : 'notițe'}
                            </p>
                            <div className="space-y-2.5">
                                {filtered.map(note => (
                                    <NoteCard key={note.id} note={note}
                                        onOpen={() => setExpandedNote(note)}
                                        onBookmark={() => toggleBookmark(note)} />
                                ))}
                            </div>
                            {filtered.length === 0 && (
                                <div className="flex flex-col items-center justify-center py-12 gap-3">
                                    <div className="flex items-center justify-center rounded-full"
                                        style={{ width: 56, height: 56, background: '#EDE9FE' }}>
                                        <span style={{ fontSize: 24 }}>📝</span>
                                    </div>
                                    <p className="text-gray-500 text-sm font-medium">Nicio notiță găsită</p>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

function StrokeViewer({ strokes, virtualHeight }: { strokes: Stroke[]; virtualHeight: number }) {
    const bgRef = useRef<HTMLCanvasElement>(null);
    const drawRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const panYRef = useRef(0);
    const screenRef = useRef({ w: 0, h: 0 });
    const panStartRef = useRef({ y: 0, panY: 0 });

    const repaint = useCallback(() => {
        const bg = bgRef.current;
        const draw = drawRef.current;
        if (!bg || !draw) return;
        const { w, h } = screenRef.current;
        const panY = panYRef.current;

        const bgCtx = bg.getContext('2d')!;
        bgCtx.fillStyle = '#FFFFFF';
        bgCtx.fillRect(0, 0, w, h);
        const lineH = 32;
        bgCtx.strokeStyle = '#E4E7F0';
        bgCtx.lineWidth = 0.8;
        const firstLine = Math.ceil((panY + 48) / lineH) * lineH;
        for (let vy = firstLine; vy < panY + h; vy += lineH) {
            const sy = vy - panY;
            bgCtx.beginPath(); bgCtx.moveTo(0, sy); bgCtx.lineTo(w, sy); bgCtx.stroke();
        }
        bgCtx.strokeStyle = '#FECACA'; bgCtx.lineWidth = 1.2;
        bgCtx.beginPath(); bgCtx.moveTo(44, 0); bgCtx.lineTo(44, h); bgCtx.stroke();

        const ctx = draw.getContext('2d')!;
        ctx.clearRect(0, 0, w, h);
        for (const stroke of strokes) {
            if (!stroke || !stroke.points || stroke.points.length < 2) continue;
            ctx.globalCompositeOperation = stroke.eraser ? 'destination-out' : 'source-over';
            ctx.strokeStyle = stroke.eraser ? 'rgba(0,0,0,1)' : stroke.color;
            ctx.lineWidth = stroke.eraser ? stroke.size * 6 : stroke.size;
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(stroke.points[0].x, stroke.points[0].y - panY);
            for (let i = 1; i < stroke.points.length; i++)
                ctx.lineTo(stroke.points[i].x, stroke.points[i].y - panY);
            ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
    }, [strokes]);

    useEffect(() => {
        const container = containerRef.current;
        const bg = bgRef.current;
        const draw = drawRef.current;
        if (!container || !bg || !draw) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        screenRef.current = { w, h };
        bg.width = w; bg.height = h;
        draw.width = w; draw.height = h;
        repaint();
    }, [repaint]);

    const maxPanY = () => Math.max(0, (virtualHeight || screenRef.current.h * 4) - screenRef.current.h);

    const onTouchStart = (e: React.TouchEvent) => {
        panStartRef.current = { y: e.touches[0].clientY, panY: panYRef.current };
    };

    const onTouchMove = (e: React.TouchEvent) => {
        e.preventDefault();
        const dy = panStartRef.current.y - e.touches[0].clientY;
        panYRef.current = Math.max(0, Math.min(panStartRef.current.panY + dy, maxPanY()));
        repaint();
    };

    return (
        <div ref={containerRef} className="relative w-full h-full touch-none"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}>
            <canvas ref={bgRef} className="absolute inset-0 w-full h-full" />
            <canvas ref={drawRef} className="absolute inset-0 w-full h-full" />
        </div>
    );
}

function RecordingsView({ subjects }: { subjects: SubjectRecord[] }) {
    const { user } = useAuth();
    const [hasPermission, setHasPermission] = useState<boolean | null>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [recordings, setRecordings] = useState<RecordingRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [playingId, setPlayingId] = useState<number | null>(null);
    const [showSubjectPicker, setShowSubjectPicker] = useState(false);
    const [pendingSubjectId, setPendingSubjectId] = useState<number>(0);
    const [toast, setToast] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const showToast = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast(null), 4000);
    };

    const loadRecordings = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const { recordings: list } = await Recordings.getRecordings({ userId: user.id });
            setRecordings(list);
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        (async () => {
            const { granted } = await Recordings.requestPermission();
            setHasPermission(granted);
            if (granted) loadRecordings();
            else setLoading(false);
        })();
    }, [user]);

    useEffect(() => {
        if (isRecording) {
            setElapsed(0);
            timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
        } else {
            if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        }
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, [isRecording]);

    const requestPerm = async () => {
        const { granted } = await Recordings.requestPermission();
        setHasPermission(granted);
        if (granted) loadRecordings();
    };

    const startRec = async (subjectId: number) => {
        setShowSubjectPicker(false);
        try {
            await Recordings.startRecording();
            setPendingSubjectId(subjectId);
            setIsRecording(true);
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        }
    };

    const stopRec = async () => {
        if (!user) return;
        const sub = subjects.find(s => s.id === pendingSubjectId);
        try {
            const rec = await Recordings.stopRecording({
                userId: user.id,
                title: `Înregistrare ${fmtDate(Date.now())}`,
                subject: sub?.name ?? '',
            });
            setIsRecording(false);
            setRecordings(prev => [rec, ...prev]);
            tryAwardBadge(user.id, 'first_recording');
        } catch (e) {
            setIsRecording(false);
            showToast(e instanceof Error ? e.message : String(e));
        }
    };

    const togglePlay = async (rec: RecordingRecord) => {
        if (playingId === rec.id) {
            audioRef.current?.pause();
            setPlayingId(null);
            return;
        }
        try {
            if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
            const { uri } = await Recordings.getAudioUri({ id: rec.id });
            const audio = new Audio(uri);
            audio.onended = () => setPlayingId(null);
            audioRef.current = audio;
            await audio.play();
            setPlayingId(rec.id);
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        }
    };

    const deleteRec = async (rec: RecordingRecord) => {
        if (!user) return;
        try {
            await Recordings.deleteRecording({ id: rec.id, userId: user.id });
            if (playingId === rec.id) { audioRef.current?.pause(); setPlayingId(null); }
            setRecordings(prev => prev.filter(r => r.id !== rec.id));
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        }
    };

    if (hasPermission === false) {
        return (
            <div className="flex flex-col items-center justify-center flex-1 gap-4 px-6">
                <div className="flex items-center justify-center rounded-full" style={{ width: 64, height: 64, background: '#EDE9FE' }}>
                    <MicOff size={28} color="#7C3AED" />
                </div>
                <p className="text-sm text-gray-600 text-center">Permisiunea pentru microfon este necesară pentru înregistrări.</p>
                <button onClick={requestPerm}
                    className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
                    style={{ background: '#7C3AED' }}>
                    Acordă permisiune
                </button>
            </div>
        );
    }

    const fmtElapsed = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

    const selectedSub = subjects.find(s => s.id === pendingSubjectId);

    return (
        <div className="flex flex-col flex-1 overflow-hidden">
            {toast && (
                <div className="fixed bottom-24 left-4 right-4 z-50 rounded-2xl px-4 py-3 text-xs text-white font-medium"
                    style={{ background: '#EF4444', boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
                    {toast}
                </div>
            )}

            {/* Subject picker sheet */}
            {showSubjectPicker && (
                <div className="fixed inset-0 z-40 flex items-end" style={{ background: 'rgba(0,0,0,0.4)' }}
                    onClick={() => setShowSubjectPicker(false)}>
                    <div className="w-full bg-white rounded-t-3xl p-6 space-y-4"
                        onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <p className="text-[#1E1B4B] text-sm font-bold">Selectează materia</p>
                            <button onClick={() => setShowSubjectPicker(false)}><X size={18} color="#9CA3AF" /></button>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                            <button onClick={() => setPendingSubjectId(0)}
                                className="rounded-full px-3 py-1.5 text-xs transition-all"
                                style={{
                                    background: pendingSubjectId === 0 ? '#7C3AED' : '#F3F4F6',
                                    color: pendingSubjectId === 0 ? 'white' : '#6B7280',
                                    fontWeight: pendingSubjectId === 0 ? 600 : 400,
                                }}>
                                Niciuna
                            </button>
                            {subjects.map(s => (
                                <button key={s.id} onClick={() => setPendingSubjectId(s.id)}
                                    className="rounded-full px-3 py-1.5 text-xs transition-all"
                                    style={{
                                        background: pendingSubjectId === s.id ? s.color : s.bg,
                                        color: pendingSubjectId === s.id ? 'white' : s.color,
                                        fontWeight: pendingSubjectId === s.id ? 600 : 400,
                                    }}>
                                    {s.abbreviation || s.name}
                                </button>
                            ))}
                        </div>
                        <button onClick={() => startRec(pendingSubjectId)}
                            className="w-full rounded-xl py-3 text-sm font-semibold text-white"
                            style={{ background: '#7C3AED' }}>
                            Începe înregistrarea
                        </button>
                    </div>
                </div>
            )}

            {/* Record button area */}
            <div className="flex flex-col items-center py-6 gap-3" style={{ background: '#F8F7FF' }}>
                {isRecording ? (
                    <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        <span className="text-sm font-mono font-semibold text-red-500">{fmtElapsed(elapsed)}</span>
                        {selectedSub && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold ml-1"
                                style={{ background: selectedSub.bg, color: selectedSub.color }}>
                                {selectedSub.abbreviation || selectedSub.name}
                            </span>
                        )}
                    </div>
                ) : null}
                <button
                    onClick={isRecording ? stopRec : () => setShowSubjectPicker(true)}
                    className="flex items-center justify-center rounded-full transition-transform active:scale-95"
                    style={{
                        width: 72, height: 72,
                        background: isRecording ? '#EF4444' : '#7C3AED',
                        boxShadow: isRecording
                            ? '0 0 0 8px rgba(239,68,68,0.15)'
                            : '0 4px 20px rgba(124,58,237,0.35)',
                    }}>
                    {isRecording ? <Square size={28} color="white" fill="white" /> : <Mic size={28} color="white" />}
                </button>
                <p className="text-xs text-gray-400">{isRecording ? 'Apasă pentru a opri' : 'Apasă pentru a înregistra'}</p>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-4 pb-6" style={{ scrollbarWidth: 'none' }}>
                {loading ? (
                    <div className="flex justify-center py-8">
                        <div className="rounded-full w-6 h-6 border-2 border-violet-300 border-t-violet-600 animate-spin" />
                    </div>
                ) : recordings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 gap-3">
                        <div className="flex items-center justify-center rounded-full" style={{ width: 56, height: 56, background: '#EDE9FE' }}>
                            <Mic size={24} color="#7C3AED" />
                        </div>
                        <p className="text-gray-500 text-sm font-medium">Nicio înregistrare</p>
                    </div>
                ) : (
                    <div className="space-y-2.5 pt-2">
                        {recordings.map(rec => {
                            const recSub = subjects.find(s => s.name === rec.subject);
                            return (
                                <div key={rec.id} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3"
                                    style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.06)' }}>
                                    <button onClick={() => togglePlay(rec)}
                                        className="flex items-center justify-center rounded-full shrink-0"
                                        style={{ width: 40, height: 40, background: '#EDE9FE' }}>
                                        {playingId === rec.id
                                            ? <Pause size={18} color="#7C3AED" />
                                            : <Play size={18} color="#7C3AED" />}
                                    </button>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-semibold text-[#1E1B4B] truncate">{rec.title}</p>
                                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                            {recSub && (
                                                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
                                                    style={{ background: recSub.bg, color: recSub.color }}>
                                                    {recSub.abbreviation || recSub.name}
                                                </span>
                                            )}
                                            <span className="text-[10px] text-gray-400 flex items-center gap-0.5">
                                                <Clock size={8} /> {fmtDate(rec.createdAt)} · {fmtDuration(rec.durationMs)}
                                            </span>
                                        </div>
                                    </div>
                                    <button onClick={() => deleteRec(rec)} className="p-1.5 shrink-0">
                                        <Trash2 size={15} color="#D1D5DB" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}

function NoteCard({ note, onOpen, onBookmark }: { note: NoteRecord; onOpen: () => void; onBookmark: () => void }) {
    const tags = parseTags(note.tags);
    const hasStrokes = (() => { try { return JSON.parse(note.strokesJson).length > 0; } catch { return false; } })();

    return (
        <button onClick={onOpen} className="w-full text-left rounded-2xl overflow-hidden"
            style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <div style={{
                background: `repeating-linear-gradient(#FEFDFB,#FEFDFB 23px,#ECF0F8 24px)`,
                borderLeft: `3px solid ${note.subjectColor || '#7C3AED'}`,
            }}>
                <div className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                        {note.subject ? (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full shrink-0 mt-0.5 font-bold"
                                style={{ background: note.subjectBg, color: note.subjectColor }}>
                                {note.subject}
                            </span>
                        ) : <span />}
                        <button onClickCapture={e => { e.stopPropagation(); onBookmark(); }} className="shrink-0 p-0.5">
                            <Bookmark size={13}
                                fill={note.bookmarked ? '#F59E0B' : 'none'}
                                color={note.bookmarked ? '#F59E0B' : '#D1D5DB'} />
                        </button>
                    </div>

                    <p className="text-[#1E1B4B] text-xs mt-1.5 leading-snug font-semibold">{note.title}</p>

                    <div className="flex items-center justify-between mt-2.5 pt-2"
                        style={{ borderTop: '1px solid rgba(0,0,0,0.04)' }}>
                        <div className="flex gap-1 flex-wrap">
                            {tags.slice(0, 2).map(tag => (
                                <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-full"
                                    style={{ background: note.subjectBg || '#EDE9FE', color: note.subjectColor || '#7C3AED' }}>
                                    #{tag}
                                </span>
                            ))}
                            {hasStrokes && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full"
                                    style={{ background: '#F3F0FF', color: '#7C3AED' }}>
                                    ✏ desen
                                </span>
                            )}
                        </div>
                        <span className="flex items-center gap-0.5 text-[10px] text-gray-300 shrink-0">
                            <Clock size={8} /> {fmtDate(note.updatedAt)}
                        </span>
                    </div>
                </div>
            </div>
        </button>
    );
}
