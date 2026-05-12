import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { Presence, PresenceSession, PresenceRecord, WINDOW_MS } from '../../lib/presence';
import { Subjects, SubjectRecord } from '../../lib/subjects';
import { QrScanner } from '../../lib/qrscanner';
import { ChevronLeft, X, Users, QrCode, CheckCircle2, Clock } from 'lucide-react';

// ── QR generator (same pattern as FriendsScreen) ─────────────────────────────

function QRCodeBox({ value, size = 200 }: { value: string; size?: number }) {
    const [svgHtml, setSvgHtml] = useState('');
    useEffect(() => {
        if (!value) return;
        import('qrcode').then(QRCode =>
            QRCode.toString(value, { type: 'svg', color: { dark: '#1E1B4B', light: '#00000000' }, margin: 1 })
                .then(svg => setSvgHtml(svg))
                .catch(() => {})
        );
    }, [value]);
    if (!svgHtml) return <div style={{ width: size, height: size, background: '#F3F4F6', borderRadius: 16 }} />;
    return (
        <div style={{ width: size, height: size }}
            dangerouslySetInnerHTML={{ __html: svgHtml
                .replace(/width="[^"]*"/, `width="${size}"`)
                .replace(/height="[^"]*"/, `height="${size}"`) }} />
    );
}

// ── Countdown ring ────────────────────────────────────────────────────────────

function CountdownRing({ expiresInMs }: { expiresInMs: number }) {
    const pct = Math.max(0, expiresInMs / WINDOW_MS);
    const r = 18;
    const circ = 2 * Math.PI * r;
    const dash = pct * circ;
    const secs = Math.ceil(expiresInMs / 1000);
    return (
        <div className="flex flex-col items-center gap-1">
            <svg width={48} height={48} viewBox="0 0 48 48">
                <circle cx={24} cy={24} r={r} fill="none" stroke="#E5E7EB" strokeWidth={3} />
                <circle cx={24} cy={24} r={r} fill="none"
                    stroke={secs <= 5 ? '#EF4444' : '#7C3AED'}
                    strokeWidth={3}
                    strokeDasharray={`${dash} ${circ}`}
                    strokeLinecap="round"
                    transform="rotate(-90 24 24)" />
                <text x={24} y={28} textAnchor="middle" fontSize={13} fontWeight={700}
                    fill={secs <= 5 ? '#EF4444' : '#1E1B4B'}>
                    {secs}
                </text>
            </svg>
            <span className="text-[9px] text-gray-400">sec</span>
        </div>
    );
}

// ── Teacher view ──────────────────────────────────────────────────────────────

function TeacherPresenceView({ onBack }: { onBack: () => void }) {
    const { user } = useAuth();
    const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
    const [session, setSession] = useState<PresenceSession | null>(null);
    const [token, setToken] = useState('');
    const [expiresInMs, setExpiresInMs] = useState(WINDOW_MS);
    const [records, setRecords] = useState<PresenceRecord[]>([]);
    const [label, setLabel] = useState('Prezență');
    const [selectedSubject, setSelectedSubject] = useState<SubjectRecord | null>(null);
    const [step, setStep] = useState<'pick' | 'active'>('pick');
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState('');
    const tokenTimer = useRef<ReturnType<typeof setInterval> | null>(null);
    const attendanceTimer = useRef<ReturnType<typeof setInterval> | null>(null);

    const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

    useEffect(() => {
        if (!user) return;
        Subjects.getTeacherSubjects({ teacherId: user.id })
            .then(r => setSubjects(r.subjects))
            .catch(() => {});
    }, [user]);

    const refreshToken = useCallback(async (sessionId: number) => {
        try {
            const { token: t, expiresInMs: ms } = await Presence.getToken({ sessionId });
            setToken(t);
            setExpiresInMs(ms);
        } catch { /* ignore */ }
    }, []);

    const refreshAttendance = useCallback(async (sessionId: number) => {
        try {
            const { records: recs } = await Presence.getAttendance({ sessionId });
            setRecords(recs);
        } catch { /* ignore */ }
    }, []);

    const startSession = async () => {
        if (!user || !selectedSubject) return;
        setLoading(true);
        try {
            const s = await Presence.startSession({
                teacherId: user.id,
                subjectId: selectedSubject.id,
                subjectName: selectedSubject.name,
                label,
            });
            setSession(s);
            setToken(s.currentToken);
            setExpiresInMs(s.expiresInMs);
            setStep('active');

            // Refresh token every second (for countdown) + swap on new window
            tokenTimer.current = setInterval(async () => {
                const ms = WINDOW_MS - (Date.now() % WINDOW_MS);
                setExpiresInMs(ms);
                if (ms > WINDOW_MS - 1100) {
                    // just rolled over — fetch new token
                    await refreshToken(s.id);
                }
            }, 1000);

            attendanceTimer.current = setInterval(() => refreshAttendance(s.id), 3000);
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        } finally {
            setLoading(false);
        }
    };

    const endSession = async () => {
        if (!user || !session) return;
        try {
            await Presence.endSession({ sessionId: session.id, teacherId: user.id });
        } catch { /* ignore */ }
        if (tokenTimer.current) clearInterval(tokenTimer.current);
        if (attendanceTimer.current) clearInterval(attendanceTimer.current);
        setSession(null);
        setStep('pick');
        setRecords([]);
    };

    useEffect(() => () => {
        if (tokenTimer.current) clearInterval(tokenTimer.current);
        if (attendanceTimer.current) clearInterval(attendanceTimer.current);
    }, []);

    if (step === 'pick') {
        return (
            <div className="flex flex-col h-full bg-[#F8F7FF]">
                {toast && <div className="fixed bottom-24 left-4 right-4 z-50 rounded-2xl px-4 py-3 text-xs text-white font-medium" style={{ background: '#EF4444' }}>{toast}</div>}
                <div className="px-5 pt-4 pb-5" style={{ background: 'linear-gradient(145deg,#1E1B4B 0%,#4F46E5 100%)', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
                    <div className="flex items-center gap-3 mb-4">
                        <button onClick={onBack} className="p-1"><ChevronLeft size={22} color="white" /></button>
                        <h1 className="text-white text-base font-bold">Prezență</h1>
                    </div>
                    <p className="text-white/70 text-xs">Selectează materia și pornește sesiunea</p>
                </div>

                <div className="flex-1 overflow-y-auto px-4 pt-5 pb-6 space-y-4" style={{ scrollbarWidth: 'none' }}>
                    <div>
                        <label className="text-xs font-semibold text-[#1E1B4B] mb-2 block">Etichetă sesiune</label>
                        <input value={label} onChange={e => setLabel(e.target.value)}
                            placeholder="ex: Curs 3, Laborator 5..."
                            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-indigo-400" />
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-[#1E1B4B] mb-2 block">Materie</label>
                        <div className="space-y-2">
                            {subjects.length === 0 && <p className="text-gray-400 text-xs text-center py-4">Nicio materie creată</p>}
                            {subjects.map(s => (
                                <button key={s.id} onClick={() => setSelectedSubject(s)}
                                    className="w-full flex items-center gap-3 rounded-2xl px-4 py-3 bg-white text-left border-2 transition-all"
                                    style={{ borderColor: selectedSubject?.id === s.id ? s.color : 'transparent', boxShadow: '0 1px 6px rgba(0,0,0,0.05)' }}>
                                    <div className="flex items-center justify-center rounded-xl shrink-0" style={{ width: 40, height: 40, background: s.bg }}>
                                        <span className="text-xs font-bold" style={{ color: s.color }}>{s.abbreviation}</span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-[#1E1B4B] truncate">{s.name}</p>
                                        <p className="text-[10px] text-gray-400">Anul {s.year} · Sem. {s.semester}</p>
                                    </div>
                                    {selectedSubject?.id === s.id && <CheckCircle2 size={16} style={{ color: s.color }} />}
                                </button>
                            ))}
                        </div>
                    </div>

                    <button onClick={startSession} disabled={!selectedSubject || loading}
                        className="w-full rounded-2xl py-3.5 text-sm font-bold text-white disabled:opacity-40"
                        style={{ background: 'linear-gradient(135deg,#7C3AED,#4F46E5)' }}>
                        {loading ? 'Se pornește...' : 'Pornește sesiunea'}
                    </button>
                </div>
            </div>
        );
    }

    // Active session
    return (
        <div className="flex flex-col h-full bg-[#F8F7FF]">
            {toast && <div className="fixed bottom-24 left-4 right-4 z-50 rounded-2xl px-4 py-3 text-xs text-white font-medium" style={{ background: '#EF4444' }}>{toast}</div>}

            <div className="px-5 pt-4 pb-5" style={{ background: 'linear-gradient(145deg,#1E1B4B 0%,#4F46E5 100%)', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                        <span className="text-white text-xs font-semibold">Sesiune activă</span>
                    </div>
                    <button onClick={endSession}
                        className="flex items-center gap-1.5 rounded-xl px-3 py-1.5"
                        style={{ background: 'rgba(239,68,68,0.25)' }}>
                        <X size={12} color="#FCA5A5" />
                        <span className="text-[11px] font-semibold text-red-300">Încheie</span>
                    </button>
                </div>
                <p className="text-white font-bold text-base">{session?.subjectName}</p>
                <p className="text-white/60 text-xs">{session?.label}</p>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pt-5 pb-6 space-y-4" style={{ scrollbarWidth: 'none' }}>
                {/* QR card */}
                <div className="bg-white rounded-3xl p-5 flex flex-col items-center gap-4" style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
                    <div className="flex items-center justify-between w-full">
                        <p className="text-xs font-semibold text-[#1E1B4B]">QR prezență</p>
                        <CountdownRing expiresInMs={expiresInMs} />
                    </div>
                    <div className="p-3 rounded-2xl" style={{ background: '#F5F3FF' }}>
                        <QRCodeBox value={token} size={200} />
                    </div>
                    <p className="text-[10px] text-gray-400 text-center">QR-ul se reîmprospătează automat la fiecare 30 secunde</p>
                </div>

                {/* Attendance list */}
                <div className="bg-white rounded-2xl p-4" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
                    <div className="flex items-center gap-2 mb-3">
                        <Users size={14} color="#7C3AED" />
                        <p className="text-xs font-semibold text-[#1E1B4B]">Prezenți</p>
                        <span className="ml-auto text-xs font-bold text-violet-600">{records.length}</span>
                    </div>
                    {records.length === 0 ? (
                        <p className="text-center text-gray-400 text-xs py-4">Niciun student marcat încă</p>
                    ) : (
                        <div className="space-y-2">
                            {records.map(r => (
                                <div key={r.id} className="flex items-center gap-2.5 py-1.5">
                                    <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: '#EDE9FE' }}>
                                        <span className="text-[10px] font-bold text-violet-700">
                                            {r.studentName.charAt(0).toUpperCase()}
                                        </span>
                                    </div>
                                    <span className="flex-1 text-xs font-medium text-gray-800 truncate">{r.studentName}</span>
                                    <span className="text-[9px] text-gray-400">
                                        {new Date(r.markedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    <CheckCircle2 size={13} color="#22C55E" />
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// ── Student view ──────────────────────────────────────────────────────────────

function StudentPresenceView({ onBack }: { onBack: () => void }) {
    const { user } = useAuth();
    const [scanning, setScanning] = useState(false);
    const [result, setResult] = useState<{ success: boolean; subjectName: string; label: string; alreadyMarked: boolean } | null>(null);
    const [error, setError] = useState('');

    const handleScan = async () => {
        if (!user) return;
        setScanning(true);
        setError('');
        setResult(null);
        try {
            const { value } = await QrScanner.scan();
            const res = await Presence.markPresence({
                studentId: user.id,
                token: value,
                studentName: user.name,
            });
            setResult({ success: true, subjectName: res.subjectName, label: res.label, alreadyMarked: res.alreadyMarked });
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        } finally {
            setScanning(false);
        }
    };

    return (
        <div className="flex flex-col h-full bg-[#F8F7FF]">
            <div className="px-5 pt-4 pb-5" style={{ background: 'linear-gradient(145deg,#1E1B4B 0%,#4F46E5 100%)', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
                <div className="flex items-center gap-3 mb-2">
                    <button onClick={onBack} className="p-1"><ChevronLeft size={22} color="white" /></button>
                    <h1 className="text-white text-base font-bold">Prezență</h1>
                </div>
                <p className="text-white/60 text-xs">Scanează QR-ul afișat de profesor</p>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center px-6 gap-6">
                {result ? (
                    <div className="w-full bg-white rounded-3xl p-6 flex flex-col items-center gap-4" style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
                        <div className="flex items-center justify-center rounded-full"
                            style={{ width: 72, height: 72, background: result.alreadyMarked ? '#FFFBEB' : '#ECFDF5' }}>
                            <span style={{ fontSize: 36 }}>{result.alreadyMarked ? '⚠️' : '✅'}</span>
                        </div>
                        <div className="text-center">
                            <p className="text-[#1E1B4B] text-base font-bold">
                                {result.alreadyMarked ? 'Deja marcat!' : 'Prezență confirmată!'}
                            </p>
                            <p className="text-gray-500 text-sm mt-1">{result.subjectName}</p>
                            <p className="text-gray-400 text-xs mt-0.5">{result.label}</p>
                        </div>
                        <button onClick={() => setResult(null)}
                            className="w-full rounded-xl py-3 text-sm font-semibold text-white"
                            style={{ background: '#7C3AED' }}>
                            Scanează din nou
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-col items-center gap-2 text-center">
                            <div className="flex items-center justify-center rounded-3xl"
                                style={{ width: 96, height: 96, background: '#EDE9FE' }}>
                                <QrCode size={44} color="#7C3AED" />
                            </div>
                            <p className="text-[#1E1B4B] text-sm font-semibold mt-2">Marchează prezența</p>
                            <p className="text-gray-400 text-xs px-4">Apasă butonul și îndreaptă camera spre QR-ul de pe ecranul profesorului</p>
                        </div>

                        {error && (
                            <div className="w-full rounded-2xl px-4 py-3 text-xs text-white font-medium text-center" style={{ background: '#EF4444' }}>
                                {error}
                            </div>
                        )}

                        <button onClick={handleScan} disabled={scanning}
                            className="w-full rounded-2xl py-4 text-sm font-bold text-white flex items-center justify-center gap-2 disabled:opacity-50"
                            style={{ background: 'linear-gradient(135deg,#7C3AED,#4F46E5)', boxShadow: '0 4px 20px rgba(124,58,237,0.4)' }}>
                            <QrCode size={18} color="white" />
                            {scanning ? 'Se scanează...' : 'Scanează QR'}
                        </button>

                        <div className="flex items-center gap-1.5 text-gray-400">
                            <Clock size={11} />
                            <span className="text-[10px]">QR-ul profesorului expiră la fiecare 30 secunde</span>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

// ── Root ──────────────────────────────────────────────────────────────────────

export function PresenceScreen() {
    const { isTeacher } = useAuth();
    const navigate = useNavigate();
    const onBack = () => navigate(-1);
    return isTeacher
        ? <TeacherPresenceView onBack={onBack} />
        : <StudentPresenceView onBack={onBack} />;
}
