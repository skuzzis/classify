import { useState, useEffect, useRef, useCallback } from 'react';
import {
    UserPlus, X, Check, ChevronLeft, Send, MessageCircle, Clock,
    UserCheck, Bell, QrCode, Copy, Share2, ScanLine, Users,
    FileText, Headphones, FolderOpen, Plus, ChevronDown,
    Play, Square, PlusCircle,
} from 'lucide-react';
import {
    Friends, FriendUser, ChatMessage, GroupMessage, FriendRequest,
    ChatGroup, MessageType, SharedRef, buildShareRef, parseShareRef,
    formatLastSeen, isOnline,
} from '../../lib/friends';
import { QrScanner } from '../../lib/qrscanner';
import { Recordings, RecordingRecord, fmtDuration } from '../../lib/recordings';
import { Notes, NoteRecord } from '../../lib/notes';
import { Materials, MaterialRecord } from '../../lib/materials';
import { Subjects } from '../../lib/subjects';
import { useAuth } from '../../context/AuthContext';
import { tryAwardBadge } from '../../lib/badges';
import { Stroke } from '../NoteCanvas';
import { mimeToLabel, mimeColor } from '../../lib/materials';

type Tab = 'friends' | 'groups' | 'qr';
type Screen = 'list' | 'dm' | 'group' | 'add' | 'newgroup';

// ── Shared sub-components ─────────────────────────────────────────────────────

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
    const initials = name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
    const colors = ['#7C3AED', '#2563EB', '#059669', '#D97706', '#DC2626'];
    const color = colors[name.charCodeAt(0) % colors.length];
    return (
        <div className="rounded-full flex items-center justify-center shrink-0 font-bold text-white"
            style={{ width: size, height: size, background: color, fontSize: size * 0.35 }}>
            {initials}
        </div>
    );
}

function GroupAvatar({ name, size = 40 }: { name: string; size?: number }) {
    const colors = ['#4F46E5', '#0891B2', '#059669', '#D97706'];
    const color = colors[name.charCodeAt(0) % colors.length];
    return (
        <div className="rounded-2xl flex items-center justify-center shrink-0"
            style={{ width: size, height: size, background: color }}>
            <Users size={size * 0.45} color="white" />
        </div>
    );
}

function OnlineDot({ online }: { online: boolean }) {
    return (
        <div className="absolute bottom-0 right-0 rounded-full border-2 border-white"
            style={{ width: 11, height: 11, background: online ? '#22C55E' : '#D1D5DB' }} />
    );
}

function QRCodeSVG({ value, size = 160, color = '#1E1B4B' }: { value: string; size?: number; color?: string }) {
    const [svgHtml, setSvgHtml] = useState('');

    useEffect(() => {
        if (!value) return;
        import('qrcode').then(QRCode => {
            QRCode.toString(value, { type: 'svg', color: { dark: color, light: '#00000000' }, margin: 1 })
                .then(svg => setSvgHtml(svg))
                .catch(() => {});
        });
    }, [value, color]);

    if (!svgHtml) return <div style={{ width: size, height: size, background: '#F3F4F6', borderRadius: 12 }} />;
    return (
        <div style={{ width: size, height: size }}
            dangerouslySetInnerHTML={{ __html: svgHtml
                .replace(/width="[^"]*"/, `width="${size}"`)
                .replace(/height="[^"]*"/, `height="${size}"`) }} />
    );
}

// ── Shared bubble types ───────────────────────────────────────────────────────

const LINE_H = 32;
const MARGIN_X = 44;

function RuledBackground({ canvasWidth, canvasHeight }: { canvasWidth: number; canvasHeight: number }) {
    const lines: number[] = [];
    for (let y = 48; y < canvasHeight; y += LINE_H) lines.push(y);
    return (
        <>
            <rect width={canvasWidth} height={canvasHeight} fill="white" />
            {lines.map(y => (
                <line key={y} x1={0} y1={y} x2={canvasWidth} y2={y}
                    stroke="#E4E7F0" strokeWidth={0.8} />
            ))}
            <line x1={MARGIN_X} y1={0} x2={MARGIN_X} y2={canvasHeight}
                stroke="#FECACA" strokeWidth={1.2} />
        </>
    );
}

function StrokesPreview({ strokesJson, virtualHeight, displayWidth, displayHeight }: {
    strokesJson: string;
    virtualHeight?: number;
    displayWidth: number;
    displayHeight: number;
}) {
    let strokes: Stroke[] = [];
    try { strokes = JSON.parse(strokesJson); } catch { return <div style={{ width: displayWidth, height: displayHeight, background: '#F9FAFB', borderRadius: 8 }} />; }

    // canvas coordinate space: full virtual width/height
    const canvasW = 400; // fixed reference width (same as a typical phone screen)
    const canvasH = virtualHeight && virtualHeight > 0 ? virtualHeight : 2000;

    // for thumbnail: show top portion (first displayHeight worth of content)
    // viewBox clips to top of the virtual canvas
    const thumbViewH = (displayHeight / displayWidth) * canvasW;

    return (
        <svg width={displayWidth} height={displayHeight}
            viewBox={`0 0 ${canvasW} ${thumbViewH}`}
            style={{ display: 'block', borderRadius: 8 }}>
            <RuledBackground canvasWidth={canvasW} canvasHeight={Math.max(canvasH, thumbViewH)} />
            {strokes.filter(s => !s.eraser).map((s, si) => {
                if (s.points.length < 2) return null;
                const d = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
                return <path key={si} d={d} stroke={s.color} strokeWidth={s.size}
                    strokeLinecap="round" strokeLinejoin="round" fill="none" />;
            })}
        </svg>
    );
}

function StrokesFullView({ strokesJson, virtualHeight, width }: {
    strokesJson: string;
    virtualHeight?: number;
    width: number;
}) {
    let strokes: Stroke[] = [];
    try { strokes = JSON.parse(strokesJson); } catch { return <div style={{ width, height: 400, background: '#F9FAFB' }} />; }

    const canvasW = 400;
    const canvasH = virtualHeight && virtualHeight > 0 ? virtualHeight : 2000;
    const scale = width / canvasW;

    return (
        <svg width={width} height={canvasH * scale}
            viewBox={`0 0 ${canvasW} ${canvasH}`}
            style={{ display: 'block' }}>
            <RuledBackground canvasWidth={canvasW} canvasHeight={canvasH} />
            {strokes.filter(s => !s.eraser).map((s, si) => {
                if (s.points.length < 2) return null;
                const d = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
                return <path key={si} d={d} stroke={s.color} strokeWidth={s.size}
                    strokeLinecap="round" strokeLinejoin="round" fill="none" />;
            })}
        </svg>
    );
}

function NoteBubble({ sharedRef, isMine }: { sharedRef: SharedRef; isMine: boolean }) {
    const [expanded, setExpanded] = useState(false);
    const bg = isMine ? 'rgba(255,255,255,0.12)' : '#F3F4F6';
    const textColor = isMine ? 'white' : '#1E1B4B';
    const subColor = isMine ? 'rgba(255,255,255,0.65)' : '#6B7280';
    const hasStrokes = !!sharedRef.strokesJson;

    return (
        <>
            <button onClick={() => hasStrokes && setExpanded(true)}
                className="w-full rounded-xl overflow-hidden text-left"
                style={{ background: bg }}>
                {hasStrokes && (
                    <div style={{ width: '100%', height: 120, overflow: 'hidden', borderRadius: '8px 8px 0 0' }}>
                        <StrokesPreview
                            strokesJson={sharedRef.strokesJson!}
                            virtualHeight={sharedRef.virtualHeight}
                            displayWidth={240}
                            displayHeight={120}
                        />
                    </div>
                )}
                <div className="px-3 py-2 flex items-center gap-2">
                    <FileText size={13} style={{ color: isMine ? 'rgba(255,255,255,0.8)' : '#7C3AED', flexShrink: 0 }} />
                    <div className="min-w-0">
                        <p className="text-xs font-bold truncate" style={{ color: textColor }}>{sharedRef.title}</p>
                        {sharedRef.subtitle && <p className="text-[10px] truncate" style={{ color: subColor }}>{sharedRef.subtitle}</p>}
                    </div>
                    {hasStrokes && <span className="text-[10px] ml-auto shrink-0" style={{ color: subColor }}>Apasă</span>}
                </div>
            </button>
            {expanded && sharedRef.strokesJson && (
                <div className="fixed inset-0 z-50 flex flex-col" style={{ background: 'white' }}>
                    <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
                        <button onClick={() => setExpanded(false)} className="p-1">
                            <ChevronLeft size={22} color="#374151" />
                        </button>
                        <p className="text-sm font-bold text-gray-900 flex-1 truncate">{sharedRef.title}</p>
                    </div>
                    <div className="flex-1 overflow-auto">
                        <StrokesFullView
                            strokesJson={sharedRef.strokesJson}
                            virtualHeight={sharedRef.virtualHeight}
                            width={window.innerWidth}
                        />
                    </div>
                </div>
            )}
        </>
    );
}

function MaterialBubble({ sharedRef, isMine }: { sharedRef: SharedRef; isMine: boolean }) {
    const [opening, setOpening] = useState(false);
    const bg = isMine ? 'rgba(255,255,255,0.12)' : '#F3F4F6';
    const textColor = isMine ? 'white' : '#1E1B4B';
    const subColor = isMine ? 'rgba(255,255,255,0.65)' : '#6B7280';
    const label = mimeToLabel(sharedRef.mimeType ?? '');
    const { color, bg: badgeBg } = mimeColor(label);

    const open = async () => {
        setOpening(true);
        try { await Materials.openFile({ id: sharedRef.refId }); }
        catch { /* system viewer not found — ignore */ }
        finally { setOpening(false); }
    };

    return (
        <button onClick={open} disabled={opening}
            className="w-full rounded-xl px-3 py-3 flex items-center gap-3 text-left"
            style={{ background: bg }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: badgeBg }}>
                <span className="text-[10px] font-bold" style={{ color }}>{label}</span>
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: textColor }}>{sharedRef.title}</p>
                <p className="text-[10px] truncate" style={{ color: subColor }}>
                    {sharedRef.fileName ?? sharedRef.subtitle ?? ''}
                </p>
            </div>
            <FolderOpen size={14} style={{ color: subColor, flexShrink: 0 }} />
        </button>
    );
}

function AudioBubble({ filePath, isMine }: { filePath: string; isMine: boolean }) {
    const [playing, setPlaying] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const toggle = () => {
        if (!audioRef.current) {
            audioRef.current = new Audio(filePath);
            audioRef.current.onended = () => setPlaying(false);
        }
        if (playing) { audioRef.current.pause(); setPlaying(false); }
        else { audioRef.current.play(); setPlaying(true); }
    };

    return (
        <button onClick={toggle} className="flex items-center gap-2 rounded-xl px-3 py-2.5"
            style={{ background: isMine ? 'rgba(255,255,255,0.15)' : '#F3F4F6' }}>
            <div className="w-7 h-7 rounded-full flex items-center justify-center"
                style={{ background: isMine ? 'rgba(255,255,255,0.25)' : '#7C3AED' }}>
                {playing ? <Square size={10} color="white" /> : <Play size={10} color="white" />}
            </div>
            <div className="flex gap-0.5 items-end" style={{ height: 20 }}>
                {[3,5,8,6,4,7,5,3,6,8,4,5].map((h, i) => (
                    <div key={i} className="w-0.5 rounded-full"
                        style={{ height: h * 2, background: isMine ? 'rgba(255,255,255,0.7)' : '#7C3AED', opacity: playing ? 1 : 0.5 }} />
                ))}
            </div>
            <span className="text-[11px]" style={{ color: isMine ? 'rgba(255,255,255,0.8)' : '#6B7280' }}>
                {playing ? 'Redare...' : 'Apasă'}
            </span>
        </button>
    );
}

// ── Attachment picker ─────────────────────────────────────────────────────────

interface AttachPickerProps {
    userId: number;
    recipientIds?: number[];
    onSend: (type: MessageType, content: string, filePath: string) => void;
    onClose: () => void;
}

function AttachPicker({ userId, recipientIds = [], onSend, onClose }: AttachPickerProps) {
    const [tab, setTab] = useState<'recordings' | 'notes' | 'materials'>('recordings');
    const [recordings, setRecordings] = useState<RecordingRecord[]>([]);
    const [notes, setNotes] = useState<NoteRecord[]>([]);
    const [materials, setMaterials] = useState<MaterialRecord[]>([]);
    const [visibleMaterials, setVisibleMaterials] = useState<MaterialRecord[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        Promise.all([
            Recordings.getRecordings({ userId }),
            Notes.getNotes({ userId }),
            Materials.getMaterials({ userId }),
        ]).then(([r, n, m]) => {
            setRecordings(r.recordings);
            setNotes(n.notes);
            setMaterials(m.materials);
        }).catch(() => {}).finally(() => setLoading(false));
    }, [userId]);

    // Filter materials by subject enrollment of recipients
    useEffect(() => {
        if (materials.length === 0) { setVisibleMaterials([]); return; }
        if (recipientIds.length === 0) { setVisibleMaterials(materials); return; }

        Promise.all(recipientIds.map(id =>
            Subjects.getSubjects({ userId: id })
                .then(({ subjects }) => subjects)
                .catch((): import('../../lib/subjects').SubjectRecord[] => [])
        ))
            .then(async allSubjectLists => {
                const enrolledNames = new Set(
                    allSubjectLists.flat().map((s: import('../../lib/subjects').SubjectRecord) => s.name.trim().toLowerCase())
                );
                const { subjects: senderSubs } = await Subjects.getSubjects({ userId });
                const senderSubMap = new Map(
                    senderSubs.map((s: import('../../lib/subjects').SubjectRecord) => [s.id, s.name.trim().toLowerCase()])
                );
                setVisibleMaterials(materials.filter(m => {
                    if (!m.subjectId) return true;
                    const subName = senderSubMap.get(m.subjectId);
                    return subName !== undefined && enrolledNames.has(subName);
                }));
            })
            .catch(() => setVisibleMaterials(materials));
    }, [materials, recipientIds, userId]);

    const sendRecording = async (rec: RecordingRecord) => {
        const { uri } = await Recordings.getAudioUri({ id: rec.id });
        onSend('recording', buildShareRef({ refType: 'recording', refId: rec.id, title: rec.title, subtitle: fmtDuration(rec.durationMs) }), uri);
    };

    const sendNote = (note: NoteRecord) => {
        onSend('note', buildShareRef({
            refType: 'note',
            refId: note.id,
            title: note.title,
            subtitle: note.subject,
            strokesJson: note.strokesJson,
            virtualHeight: note.virtualHeight,
        }), '');
    };

    const sendMaterial = (mat: MaterialRecord) => {
        onSend('material', buildShareRef({
            refType: 'material',
            refId: mat.id,
            title: mat.title,
            subtitle: mat.fileName,
            mimeType: mat.mimeType,
            fileName: mat.fileName,
        }), '');
    };

    return (
        <div className="absolute bottom-full left-0 right-0 mb-2 rounded-2xl bg-white shadow-2xl border border-gray-100 overflow-hidden"
            style={{ maxHeight: 320 }}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                <p className="text-xs font-bold text-gray-800">Trimite</p>
                <button onClick={onClose}><X size={16} color="#6B7280" /></button>
            </div>
            <div className="flex border-b border-gray-100">
                {([['recordings', 'Înregistrări', Headphones], ['notes', 'Notițe', FileText], ['materials', 'Materiale', FolderOpen]] as const).map(([key, label, Icon]) => (
                    <button key={key} onClick={() => setTab(key)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-semibold border-b-2 transition-all"
                        style={{ borderColor: tab === key ? '#7C3AED' : 'transparent', color: tab === key ? '#7C3AED' : '#9CA3AF' }}>
                        <Icon size={12} />{label}
                    </button>
                ))}
            </div>
            <div className="overflow-y-auto" style={{ maxHeight: 220, scrollbarWidth: 'none' }}>
                {loading ? (
                    <div className="flex justify-center py-8">
                        <div className="w-5 h-5 rounded-full border-2 border-violet-200 border-t-violet-600 animate-spin" />
                    </div>
                ) : tab === 'recordings' ? (
                    recordings.length === 0 ? <p className="text-xs text-gray-400 text-center py-8">Nicio înregistrare</p> :
                    recordings.map(r => (
                        <button key={r.id} onClick={() => sendRecording(r)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 text-left border-b border-gray-50">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: '#EDE9FE' }}>
                                <Headphones size={14} color="#7C3AED" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-gray-800 truncate">{r.title}</p>
                                <p className="text-[10px] text-gray-400">{fmtDuration(r.durationMs)}</p>
                            </div>
                        </button>
                    ))
                ) : tab === 'notes' ? (
                    notes.length === 0 ? <p className="text-xs text-gray-400 text-center py-8">Nicio notiță</p> :
                    notes.map(n => (
                        <button key={n.id} onClick={() => sendNote(n)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 text-left border-b border-gray-50">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: '#EDE9FE' }}>
                                <FileText size={14} color="#7C3AED" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-gray-800 truncate">{n.title}</p>
                                <p className="text-[10px] text-gray-400 truncate">{n.subject}</p>
                            </div>
                        </button>
                    ))
                ) : (
                    visibleMaterials.length === 0 ? <p className="text-xs text-gray-400 text-center py-8">Niciun material</p> :
                    visibleMaterials.map(m => (
                        <button key={m.id} onClick={() => sendMaterial(m)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 text-left border-b border-gray-50">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: '#EDE9FE' }}>
                                <FolderOpen size={14} color="#7C3AED" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-gray-800 truncate">{m.title}</p>
                                <p className="text-[10px] text-gray-400 truncate">{m.fileName}</p>
                            </div>
                        </button>
                    ))
                )}
            </div>
        </div>
    );
}

// ── Chat input bar (shared DM + group) ───────────────────────────────────────

interface ChatInputProps {
    userId: number;
    recipientIds?: number[];
    onSend: (type: MessageType, content: string, filePath: string) => void;
}

function ChatInput({ userId, recipientIds, onSend }: ChatInputProps) {
    const [text, setText] = useState('');
    const [showAttach, setShowAttach] = useState(false);

    const sendText = () => {
        if (!text.trim()) return;
        onSend('text', text.trim(), '');
        setText('');
    };

    return (
        <div className="relative px-3 py-3 border-t border-gray-100"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)' }}>
            {showAttach && (
                <AttachPicker
                    userId={userId}
                    recipientIds={recipientIds}
                    onClose={() => setShowAttach(false)}
                    onSend={(t, c, f) => { onSend(t, c, f); setShowAttach(false); }}
                />
            )}
            <div className="flex items-center gap-2">
                <button onClick={() => setShowAttach(v => !v)}
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: showAttach ? '#7C3AED' : '#F3F4F6' }}>
                    <Plus size={16} color={showAttach ? 'white' : '#6B7280'} />
                </button>
                <div className="flex-1 flex items-center rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2">
                    <input value={text}
                        onChange={e => setText(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && sendText()}
                        placeholder="Scrie un mesaj..."
                        className="flex-1 text-sm bg-transparent outline-none text-gray-800 placeholder-gray-400" />
                </div>
                <button onClick={sendText} disabled={!text.trim()}
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 disabled:opacity-40"
                    style={{ background: '#7C3AED' }}>
                    <Send size={15} color="white" />
                </button>
            </div>
        </div>
    );
}

// ── Message bubble ────────────────────────────────────────────────────────────

function Bubble({ type, content, filePath, isMine, senderName, time }: {
    type: MessageType; content: string; filePath: string;
    isMine: boolean; senderName?: string; time: number;
}) {
    return (
        <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} gap-0.5`}>
            {senderName && !isMine && (
                <p className="text-[10px] font-semibold text-violet-500 px-1">{senderName}</p>
            )}
            <div className="max-w-[78%] rounded-2xl px-3 py-2"
                style={{
                    background: isMine ? '#7C3AED' : '#F3F4F6',
                    borderBottomRightRadius: isMine ? 4 : undefined,
                    borderBottomLeftRadius: !isMine ? 4 : undefined,
                }}>
                {(() => {
                    if (type === 'audio' && filePath) return <AudioBubble filePath={filePath} isMine={isMine} />;
                    const ref = (type === 'note' || type === 'recording' || type === 'material') ? parseShareRef(content) : null;
                    if (type === 'recording' && ref) return <>
                        <div className="flex items-center gap-2 mb-2">
                            <Headphones size={13} style={{ color: isMine ? 'rgba(255,255,255,0.8)' : '#7C3AED' }} />
                            <p className="text-xs font-bold" style={{ color: isMine ? 'white' : '#1E1B4B' }}>{ref.title}</p>
                            {ref.subtitle && <p className="text-[10px]" style={{ color: isMine ? 'rgba(255,255,255,0.6)' : '#6B7280' }}>{ref.subtitle}</p>}
                        </div>
                        {filePath && <AudioBubble filePath={filePath} isMine={isMine} />}
                    </>;
                    if (type === 'note' && ref) return <NoteBubble sharedRef={ref} isMine={isMine} />;
                    if (type === 'material' && ref) return <MaterialBubble sharedRef={ref} isMine={isMine} />;
                    return <p className="text-sm" style={{ color: isMine ? 'white' : '#111827' }}>{content}</p>;
                })()}
                <p className="text-[9px] mt-0.5 text-right"
                    style={{ color: isMine ? 'rgba(255,255,255,0.55)' : '#9CA3AF' }}>
                    {new Date(time).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                </p>
            </div>
        </div>
    );
}

// ── DM Chat view ──────────────────────────────────────────────────────────────

function DMChatView({ friend, onBack }: { friend: FriendUser; onBack: () => void }) {
    const { user } = useAuth();
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const bottomRef = useRef<HTMLDivElement>(null);

    const load = useCallback(async () => {
        if (!user) return;
        try {
            const { messages: msgs } = await Friends.getMessages({ userId: user.id, otherId: friend.id });
            setMessages(msgs);
        } catch { /* ignore */ } finally { setLoading(false); }
    }, [user, friend.id]);

    useEffect(() => { load(); }, [load]);
    useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

    const send = async (type: MessageType, content: string, filePath: string) => {
        if (!user) return;
        try {
            const { message } = await Friends.sendMessage({ userId: user.id, toUserId: friend.id, type, content, filePath });
            setMessages(prev => [...prev, message]);
        } catch { /* ignore */ }
    };

    const online = isOnline(friend.lastSeen);

    return (
        <div className="flex flex-col h-full bg-white">
            <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-gray-100">
                <button onClick={onBack} className="p-1"><ChevronLeft size={22} color="#374151" /></button>
                <div className="relative">
                    <Avatar name={friend.name} size={36} />
                    <OnlineDot online={online} />
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">{friend.name}</p>
                    <p className="text-[10px]" style={{ color: online ? '#22C55E' : '#9CA3AF' }}>
                        {formatLastSeen(friend.lastSeen)}
                    </p>
                </div>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2" style={{ scrollbarWidth: 'none' }}>
                {loading ? (
                    <div className="flex justify-center py-8">
                        <div className="rounded-full w-5 h-5 border-2 border-violet-200 border-t-violet-600 animate-spin" />
                    </div>
                ) : messages.length === 0 ? (
                    <div className="flex flex-col items-center py-12">
                        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3" style={{ background: '#F3F0FF' }}>
                            <MessageCircle size={22} color="#7C3AED" />
                        </div>
                        <p className="text-sm font-medium text-gray-500">Niciun mesaj încă</p>
                        <p className="text-xs text-gray-400 mt-1">Trimite primul mesaj!</p>
                    </div>
                ) : messages.map(msg => (
                    <Bubble key={msg.id}
                        type={msg.type} content={msg.content} filePath={msg.filePath}
                        isMine={Number(msg.fromUserId) === user?.id}
                        time={msg.createdAt} />
                ))}
                <div ref={bottomRef} />
            </div>
            {user && <ChatInput userId={user.id} recipientIds={[friend.id]} onSend={send} />}
        </div>
    );
}

// ── Group Chat view ───────────────────────────────────────────────────────────

function GroupChatView({ group, onBack }: { group: ChatGroup; onBack: () => void }) {
    const { user } = useAuth();
    const [messages, setMessages] = useState<GroupMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [memberCount, setMemberCount] = useState(group.memberCount);
    const [memberIds, setMemberIds] = useState<number[]>([]);
    const bottomRef = useRef<HTMLDivElement>(null);

    const load = useCallback(async () => {
        if (!user) return;
        try {
            const [{ messages: msgs }, { members }] = await Promise.all([
                Friends.getGroupMessages({ userId: user.id, groupId: group.id }),
                Friends.getGroupMembers({ groupId: group.id }),
            ]);
            setMessages(msgs);
            setMemberIds(members.map((m: import('../../lib/friends').FriendUser) => m.id).filter((id: number) => id !== user.id));
        } catch { /* ignore */ } finally { setLoading(false); }
    }, [user, group.id]);

    useEffect(() => { load(); }, [load]);
    useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

    const send = async (type: MessageType, content: string, filePath: string) => {
        if (!user) return;
        try {
            const { message } = await Friends.sendGroupMessage({ userId: user.id, groupId: group.id, type, content, filePath });
            setMessages(prev => [...prev, { ...message, senderName: user.name }]);
        } catch { /* ignore */ }
    };

    return (
        <div className="flex flex-col h-full bg-white">
            <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-gray-100">
                <button onClick={onBack} className="p-1"><ChevronLeft size={22} color="#374151" /></button>
                <GroupAvatar name={group.name} size={36} />
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">{group.name}</p>
                    <p className="text-[10px] text-gray-400">{memberCount} membri</p>
                </div>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2" style={{ scrollbarWidth: 'none' }}>
                {loading ? (
                    <div className="flex justify-center py-8">
                        <div className="rounded-full w-5 h-5 border-2 border-violet-200 border-t-violet-600 animate-spin" />
                    </div>
                ) : messages.length === 0 ? (
                    <div className="flex flex-col items-center py-12">
                        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3" style={{ background: '#F3F0FF' }}>
                            <MessageCircle size={22} color="#7C3AED" />
                        </div>
                        <p className="text-sm font-medium text-gray-500">Niciun mesaj încă</p>
                    </div>
                ) : messages.map(msg => (
                    <Bubble key={msg.id}
                        type={msg.type} content={msg.content} filePath={msg.filePath}
                        isMine={Number(msg.fromUserId) === user?.id}
                        senderName={Number(msg.fromUserId) !== user?.id ? (msg.senderName ?? 'Utilizator') : undefined}
                        time={msg.createdAt} />
                ))}
                <div ref={bottomRef} />
            </div>
            {user && <ChatInput userId={user.id} recipientIds={memberIds} onSend={send} />}
        </div>
    );
}

// ── New Group view ────────────────────────────────────────────────────────────

function NewGroupView({ friends, onBack, onCreate }: {
    friends: FriendUser[];
    onBack: () => void;
    onCreate: (group: ChatGroup) => void;
}) {
    const { user } = useAuth();
    const [name, setName] = useState('');
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [loading, setLoading] = useState(false);

    const toggle = (id: number) => setSelected(prev => {
        const s = new Set(prev);
        if (s.has(id)) s.delete(id); else s.add(id);
        return s;
    });

    const create = async () => {
        if (!user || !name.trim() || selected.size === 0) return;
        setLoading(true);
        try {
            const memberIds = JSON.stringify([...selected]);
            const { group } = await Friends.createGroup({ userId: user.id, name: name.trim(), memberIds });
            tryAwardBadge(user.id, 'first_group');
            onCreate(group);
        } catch { /* ignore */ } finally { setLoading(false); }
    };

    return (
        <div className="flex flex-col h-full bg-white">
            <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-gray-100">
                <button onClick={onBack} className="p-1"><ChevronLeft size={22} color="#374151" /></button>
                <h1 className="text-base font-bold text-gray-900 flex-1">Grup nou</h1>
                <button onClick={create} disabled={loading || !name.trim() || selected.size === 0}
                    className="rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
                    style={{ background: '#7C3AED' }}>
                    {loading ? '...' : 'Crează'}
                </button>
            </div>
            <div className="px-4 pt-5 space-y-4 flex-1 overflow-y-auto">
                <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-2">Nume grup</label>
                    <input value={name} onChange={e => setName(e.target.value)}
                        placeholder="ex: Colegii de laborator"
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none text-gray-800" />
                </div>
                <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-2">
                        Adaugă prieteni ({selected.size} selectați)
                    </label>
                    {friends.length === 0 ? (
                        <p className="text-xs text-gray-400">Nu ai prieteni de adăugat</p>
                    ) : (
                        <div className="space-y-2">
                            {friends.map(f => {
                                const checked = selected.has(f.id);
                                return (
                                    <button key={f.id} onClick={() => toggle(f.id)}
                                        className="w-full flex items-center gap-3 rounded-2xl px-4 py-3"
                                        style={{ background: checked ? '#F3F0FF' : '#F9FAFB' }}>
                                        <Avatar name={f.name} size={38} />
                                        <div className="flex-1 text-left min-w-0">
                                            <p className="text-sm font-semibold text-gray-900 truncate">{f.name}</p>
                                            <p className="text-[11px] text-gray-400">@{f.handle}</p>
                                        </div>
                                        <div className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                                            style={{ background: checked ? '#7C3AED' : 'transparent', border: checked ? 'none' : '2px solid #D1D5DB' }}>
                                            {checked && <Check size={11} color="white" />}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// ── Add friend view ───────────────────────────────────────────────────────────

function AddFriendView({ onBack, onAdded, showToast }: {
    onBack: () => void;
    onAdded: () => void;
    showToast: (msg: string) => void;
}) {
    const { user } = useAuth();
    const [handle, setHandle] = useState('');
    const [found, setFound] = useState<FriendUser | null>(null);
    const [searching, setSearching] = useState(false);
    const [scanning, setScanning] = useState(false);
    const [sending, setSending] = useState(false);

    const search = async (h?: string) => {
        const query = (h ?? handle).trim().replace(/^@/, '');
        if (!query) return;
        setSearching(true);
        setFound(null);
        try {
            const { user: u } = await Friends.getUserByHandle({ handle: query });
            if (u.id === user?.id) { showToast('Acesta ești tu!'); return; }
            setFound(u);
        } catch { showToast('Utilizator negăsit'); }
        finally { setSearching(false); }
    };

    const scanQr = async () => {
        setScanning(true);
        try {
            const { value } = await QrScanner.scan();
            if (value) { const h = value.replace(/^@/, ''); setHandle(h); await search(h); }
        } catch { /* cancelled */ } finally { setScanning(false); }
    };

    const sendRequest = async () => {
        if (!user || !found) return;
        setSending(true);
        try {
            await Friends.sendFriendRequest({ userId: user.id, toUserId: found.id });
            showToast('Cerere trimisă!');
            onAdded();
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
        finally { setSending(false); }
    };

    return (
        <div className="flex flex-col h-full bg-white">
            <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-gray-100">
                <button onClick={onBack} className="p-1"><ChevronLeft size={22} color="#374151" /></button>
                <h1 className="text-base font-bold text-gray-900">Adaugă prieten</h1>
            </div>
            <div className="px-4 pt-6 space-y-4">
                <button onClick={scanQr} disabled={scanning}
                    className="w-full flex items-center justify-center gap-3 rounded-2xl py-5 disabled:opacity-60"
                    style={{ background: 'linear-gradient(135deg, #7C3AED, #4F46E5)' }}>
                    {scanning
                        ? <div className="w-6 h-6 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                        : <ScanLine size={28} color="white" />}
                    <div className="text-left">
                        <p className="text-white text-sm font-bold">{scanning ? 'Se deschide camera...' : 'Scanează QR Code'}</p>
                        <p className="text-white/70 text-xs">Îndreaptă camera spre QR-ul prietenului</p>
                    </div>
                </button>
                <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-gray-200" />
                    <span className="text-xs text-gray-400 font-medium">sau</span>
                    <div className="flex-1 h-px bg-gray-200" />
                </div>
                <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">Handle</label>
                    <div className="flex gap-2">
                        <div className="flex-1 flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-3">
                            <span className="text-gray-400 text-sm font-medium">@</span>
                            <input value={handle} onChange={e => setHandle(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && search()}
                                placeholder="prenume.nume.123"
                                className="flex-1 text-sm bg-transparent outline-none text-gray-800" />
                        </div>
                        <button onClick={() => search()} disabled={searching || !handle.trim()}
                            className="rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                            style={{ background: '#7C3AED' }}>
                            {searching ? '...' : 'Caută'}
                        </button>
                    </div>
                </div>
                {found && (
                    <div className="rounded-2xl border border-violet-100 p-4 flex items-center gap-3" style={{ background: '#FAFAFF' }}>
                        <Avatar name={found.name} size={48} />
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-gray-900">{found.name}</p>
                            <p className="text-xs text-gray-400">@{found.handle}</p>
                        </div>
                        <button onClick={sendRequest} disabled={sending}
                            className="rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                            style={{ background: '#7C3AED' }}>
                            {sending ? '...' : 'Adaugă'}
                        </button>
                    </div>
                )}
                <div className="rounded-2xl p-4" style={{ background: '#F9FAFB' }}>
                    <p className="text-xs font-semibold text-gray-500 mb-1">Handleul tău</p>
                    <p className="text-sm font-bold text-violet-700">@{user?.handle}</p>
                    <p className="text-[11px] text-gray-400 mt-1">Dă-l colegilor ca să te poată găsi</p>
                </div>
            </div>
        </div>
    );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export function FriendsScreen() {
    const { user } = useAuth();
    const [tab, setTab] = useState<Tab>('friends');
    const [screen, setScreen] = useState<Screen>('list');
    const [friends, setFriends] = useState<FriendUser[]>([]);
    const [groups, setGroups] = useState<ChatGroup[]>([]);
    const [pendingRequests, setPendingRequests] = useState<FriendRequest[]>([]);
    const [dmFriend, setDmFriend] = useState<FriendUser | null>(null);
    const [activeGroup, setActiveGroup] = useState<ChatGroup | null>(null);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);
    const [toast, setToast] = useState<string | null>(null);

    const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

    const handle = user?.handle ? `@${user.handle}` : '@utilizator';

    const load = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const [{ friends: f }, { requests: r }, { groups: g }] = await Promise.all([
                Friends.getFriends({ userId: user.id }),
                Friends.getPendingRequests({ userId: user.id }),
                Friends.getGroups({ userId: user.id }),
            ]);
            setFriends(f);
            setPendingRequests(r);
            setGroups(g);
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
        finally { setLoading(false); }
    };

    useEffect(() => { load(); }, [user]);
    useEffect(() => { if (user) Friends.updateLastSeen({ userId: user.id }).catch(() => {}); }, [user]);

    const respondRequest = async (req: FriendRequest, status: 'accepted' | 'declined') => {
        try {
            await Friends.respondToRequest({ id: req.id, status });
            setPendingRequests(prev => prev.filter(r => r.id !== req.id));
            if (status === 'accepted') {
                await load();
                if (user) tryAwardBadge(user.id, 'first_friend');
            }
        } catch (e) { showToast(e instanceof Error ? e.message : String(e)); }
    };

    if (screen === 'dm' && dmFriend) return <DMChatView friend={dmFriend} onBack={() => { setScreen('list'); setDmFriend(null); }} />;
    if (screen === 'group' && activeGroup) return <GroupChatView group={activeGroup} onBack={() => { setScreen('list'); setActiveGroup(null); }} />;
    if (screen === 'add') return <AddFriendView onBack={() => setScreen('list')} onAdded={() => { setScreen('list'); load(); }} showToast={showToast} />;
    if (screen === 'newgroup') return <NewGroupView friends={friends} onBack={() => setScreen('list')} onCreate={(g) => { setGroups(prev => [g, ...prev]); setActiveGroup(g); setScreen('group'); }} />;

    return (
        <div className="flex flex-col h-full bg-white">
            {toast && (
                <div className="fixed top-4 left-4 right-4 z-50 rounded-2xl px-4 py-3 text-xs text-white font-medium"
                    style={{ background: '#EF4444', boxShadow: '0 4px 24px rgba(0,0,0,0.2)' }}>
                    {toast}
                </div>
            )}

            {/* Header */}
            <div className="px-4 pt-4 pb-0 border-b border-gray-100">
                <div className="flex items-center justify-between mb-3">
                    <h1 className="text-base font-bold text-gray-900">Prieteni</h1>
                    <div className="flex gap-2">
                        {tab === 'friends' && (
                            <button onClick={() => setScreen('add')}
                                className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                                style={{ background: '#7C3AED' }}>
                                <UserPlus size={13} /> Adaugă
                            </button>
                        )}
                        {tab === 'groups' && (
                            <button onClick={() => setScreen('newgroup')}
                                className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                                style={{ background: '#4F46E5' }}>
                                <PlusCircle size={13} /> Grup nou
                            </button>
                        )}
                    </div>
                </div>
                <div className="flex gap-4">
                    {([['friends', 'Prieteni'], ['groups', 'Grupuri'], ['qr', 'QR Code']] as [Tab, string][]).map(([key, label]) => (
                        <button key={key} onClick={() => setTab(key)}
                            className="pb-2.5 text-sm font-semibold border-b-2 transition-all"
                            style={{ borderColor: tab === key ? '#7C3AED' : 'transparent', color: tab === key ? '#7C3AED' : '#9CA3AF' }}>
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
                {tab === 'friends' ? (
                    loading ? (
                        <div className="flex justify-center items-center h-32">
                            <div className="rounded-full w-6 h-6 border-2 border-violet-200 border-t-violet-600 animate-spin" />
                        </div>
                    ) : (
                        <div className="px-4 py-4 space-y-4">
                            {pendingRequests.length > 0 && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <Bell size={13} color="#7C3AED" />
                                        <p className="text-xs font-semibold text-gray-700">Cereri primite ({pendingRequests.length})</p>
                                    </div>
                                    <div className="space-y-2">
                                        {pendingRequests.map(req => (
                                            <div key={req.id} className="flex items-center gap-3 rounded-2xl px-4 py-3 bg-violet-50">
                                                <Avatar name={req.fromUser?.name ?? '?'} size={42} />
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-semibold text-gray-900 truncate">{req.fromUser?.name ?? 'Utilizator'}</p>
                                                    <p className="text-[11px] text-gray-400">@{req.fromUser?.handle ?? ''}</p>
                                                </div>
                                                <div className="flex gap-1.5">
                                                    <button onClick={() => respondRequest(req, 'declined')}
                                                        className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: '#FEE2E2' }}>
                                                        <X size={14} color="#EF4444" />
                                                    </button>
                                                    <button onClick={() => respondRequest(req, 'accepted')}
                                                        className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: '#DCFCE7' }}>
                                                        <Check size={14} color="#16A34A" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {friends.length === 0 ? (
                                <div className="flex flex-col items-center py-16">
                                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3" style={{ background: '#F3F0FF' }}>
                                        <UserCheck size={26} color="#7C3AED" />
                                    </div>
                                    <p className="text-sm font-medium text-gray-500 mb-1">Niciun prieten încă</p>
                                    <p className="text-xs text-gray-400 mb-4 text-center px-8">Adaugă colegi după handle sau arată-le QR-ul tău</p>
                                    <button onClick={() => setScreen('add')}
                                        className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                                        style={{ background: '#7C3AED' }}>
                                        <UserPlus size={13} /> Adaugă primul prieten
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    {friends.map(friend => {
                                        const online = isOnline(friend.lastSeen);
                                        return (
                                            <button key={friend.id} onClick={() => { setDmFriend(friend); setScreen('dm'); }}
                                                className="w-full flex items-center gap-3 rounded-2xl px-3 py-3 text-left" style={{ background: 'white' }}>
                                                <div className="relative">
                                                    <Avatar name={friend.name} size={44} />
                                                    <OnlineDot online={online} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-semibold text-gray-900 truncate">{friend.name}</p>
                                                    <div className="flex items-center gap-1 mt-0.5">
                                                        <Clock size={9} color="#9CA3AF" />
                                                        <p className="text-[10px] text-gray-400">{formatLastSeen(friend.lastSeen)}</p>
                                                    </div>
                                                </div>
                                                <MessageCircle size={16} color="#D1D5DB" />
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )
                ) : tab === 'groups' ? (
                    loading ? (
                        <div className="flex justify-center items-center h-32">
                            <div className="rounded-full w-6 h-6 border-2 border-violet-200 border-t-violet-600 animate-spin" />
                        </div>
                    ) : (
                        <div className="px-4 py-4 space-y-2">
                            {groups.length === 0 ? (
                                <div className="flex flex-col items-center py-16">
                                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3" style={{ background: '#EFF6FF' }}>
                                        <Users size={26} color="#4F46E5" />
                                    </div>
                                    <p className="text-sm font-medium text-gray-500 mb-1">Niciun grup încă</p>
                                    <p className="text-xs text-gray-400 mb-4 text-center px-8">Creează un grup cu prietenii tăi</p>
                                    <button onClick={() => setScreen('newgroup')}
                                        className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                                        style={{ background: '#4F46E5' }}>
                                        <PlusCircle size={13} /> Creează grup
                                    </button>
                                </div>
                            ) : groups.map(g => (
                                <button key={g.id} onClick={() => { setActiveGroup(g); setScreen('group'); }}
                                    className="w-full flex items-center gap-3 rounded-2xl px-3 py-3 text-left" style={{ background: 'white' }}>
                                    <GroupAvatar name={g.name} size={44} />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-gray-900 truncate">{g.name}</p>
                                        <p className="text-[10px] text-gray-400">{g.memberCount} membri</p>
                                        {g.lastMessage && (
                                            <p className="text-[11px] text-gray-400 truncate mt-0.5">{(() => {
                                                const r = parseShareRef(g.lastMessage!);
                                                if (r) return `${r.refType === 'note' ? '📝' : r.refType === 'recording' ? '🎙️' : '📄'} ${r.title}`;
                                                return g.lastMessage;
                                            })()}</p>
                                        )}
                                    </div>
                                    <MessageCircle size={16} color="#D1D5DB" />
                                </button>
                            ))}
                        </div>
                    )
                ) : (
                    /* QR TAB */
                    <div className="flex flex-col items-center px-4 py-6 space-y-4">
                        <div className="w-full rounded-3xl bg-white p-6 flex flex-col items-center gap-4"
                            style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
                            <div className="text-center">
                                <p className="text-[#1E1B4B] text-sm font-bold">QR-ul tău personal</p>
                                <p className="text-gray-400 text-xs mt-0.5">Colegii pot scana pentru a te adăuga</p>
                            </div>
                            <div className="p-5 rounded-2xl bg-gradient-to-br from-violet-50 to-indigo-50">
                                <QRCodeSVG value={user?.handle ?? ''} size={160} color="#4F46E5" />
                            </div>
                            <div className="flex flex-col items-center gap-1">
                                <p className="text-[#1E1B4B] text-sm font-bold">{handle}</p>
                                <p className="text-gray-400 text-xs">{user?.name ?? 'Utilizator'}</p>
                            </div>
                            <div className="flex gap-3 w-full">
                                <button onClick={() => setCopied(true)}
                                    className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5" style={{ background: '#EDE9FE' }}>
                                    {copied ? <Check size={14} color="#16A34A" /> : <Copy size={14} color="#7C3AED" />}
                                    <span className="text-xs font-medium text-violet-700">{copied ? 'Copiat!' : 'Copiază handle'}</span>
                                </button>
                                <button className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5" style={{ background: '#EFF6FF' }}>
                                    <Share2 size={14} color="#2563EB" />
                                    <span className="text-xs font-medium text-blue-700">Distribuie</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
