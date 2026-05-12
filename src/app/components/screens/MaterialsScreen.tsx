import { useState, useEffect } from 'react';
import {
    Search, Upload, FileText, Presentation, File, Link2, Trash2,
    ExternalLink, X, Plus,
} from 'lucide-react';
import { Materials, MaterialRecord, LinkRecord, fmtSize, mimeToLabel, mimeColor } from '../../lib/materials';
import { Subjects, SubjectRecord } from '../../lib/subjects';
import { useAuth } from '../../context/AuthContext';
import { tryAwardBadge } from '../../lib/badges';

function fmtDate(ts: number): string {
    const d = new Date(ts);
    const now = new Date();
    const diffH = (now.getTime() - d.getTime()) / 3600000;
    if (diffH < 1) return 'acum';
    if (diffH < 24) return `${Math.floor(diffH)}h`;
    if (diffH < 48) return 'ieri';
    return d.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' });
}

const FILE_ICON: Record<string, React.ComponentType<{ size: number; color: string }>> = {
    PDF: FileText,
    PPT: Presentation,
    DOC: File,
    ZIP: File,
    IMG: File,
    FILE: File,
};

export function MaterialsScreen() {
    const { user, isTeacher } = useAuth();

    const [tab, setTab] = useState<'files' | 'links'>('files');
    const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
    const [materials, setMaterials] = useState<MaterialRecord[]>([]);
    const [links, setLinks] = useState<LinkRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeSubjectId, setActiveSubjectId] = useState<number | null>(null);
    const [search, setSearch] = useState('');
    const [showAddLink, setShowAddLink] = useState(false);
    const [linkForm, setLinkForm] = useState({ title: '', url: '', description: '', subjectId: 0 });
    const [showPickSubject, setShowPickSubject] = useState(false);
    const [pendingFileSubjectId, setPendingFileSubjectId] = useState(0);
    const [toast, setToast] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);

    const showToast = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast(null), 4000);
    };

    const load = async () => {
        if (!user) return;
        setLoading(true);
        try {
            const [{ subjects: subs }, { materials: mats }, { links: lnks }] = await Promise.all([
                isTeacher
                    ? Subjects.getTeacherSubjects({ teacherId: user.id })
                    : Subjects.getSubjects({ userId: user.id }),
                Materials.getMaterials({ userId: user.id }),
                Materials.getLinks({ userId: user.id }),
            ]);
            setSubjects(subs);
            setMaterials(mats);
            setLinks(lnks);
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [user]);

    const subjectById = (id: number) => subjects.find(s => s.id === id);

    const filteredMaterials = materials.filter(m => {
        const matchSub = activeSubjectId === null || m.subjectId === activeSubjectId;
        const matchSearch = m.title.toLowerCase().includes(search.toLowerCase());
        return matchSub && matchSearch;
    });

    const filteredLinks = links.filter(l => {
        const matchSub = activeSubjectId === null || l.subjectId === activeSubjectId;
        const matchSearch = l.title.toLowerCase().includes(search.toLowerCase())
            || l.url.toLowerCase().includes(search.toLowerCase());
        return matchSub && matchSearch;
    });

    const handlePickFile = async (subjectId: number) => {
        if (!user) return;
        setShowPickSubject(false);
        setUploading(true);
        try {
            const mat = await Materials.pickFile({ userId: user.id, subjectId });
            setMaterials(prev => [mat, ...prev]);
            tryAwardBadge(user.id, 'first_material');
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            if (!msg.includes('No file selected')) showToast(msg);
        } finally {
            setUploading(false);
        }
    };

    const handleDeleteMaterial = async (id: number) => {
        if (!user) return;
        try {
            await Materials.deleteMaterial({ id, userId: user.id });
            setMaterials(prev => prev.filter(m => m.id !== id));
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        }
    };

    const handleOpenFile = async (id: number) => {
        try {
            await Materials.openFile({ id });
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        }
    };

    const handleAddLink = async () => {
        if (!user || !linkForm.url.trim()) return;
        try {
            const lnk = await Materials.addLink({
                userId: user.id,
                subjectId: linkForm.subjectId,
                title: linkForm.title.trim() || linkForm.url,
                url: linkForm.url.trim(),
                description: linkForm.description.trim(),
            });
            setLinks(prev => [lnk, ...prev]);
            setShowAddLink(false);
            setLinkForm({ title: '', url: '', description: '', subjectId: 0 });
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        }
    };

    const handleDeleteLink = async (id: number) => {
        if (!user) return;
        try {
            await Materials.deleteLink({ id, userId: user.id });
            setLinks(prev => prev.filter(l => l.id !== id));
        } catch (e) {
            showToast(e instanceof Error ? e.message : String(e));
        }
    };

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
                        {(['files', 'links'] as const).map(t => (
                            <button key={t} onClick={() => setTab(t)}
                                className="rounded-lg px-3 py-1 text-xs font-semibold transition-all"
                                style={{
                                    background: tab === t ? '#7C3AED' : 'transparent',
                                    color: tab === t ? 'white' : '#7C3AED',
                                }}>
                                {t === 'files' ? 'Fișiere' : 'Linkuri'}
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-2">
                        {tab === 'files' ? (
                            <button onClick={() => { setPendingFileSubjectId(0); setShowPickSubject(true); }} disabled={uploading}
                                className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 disabled:opacity-50"
                                style={{ background: '#7C3AED' }}>
                                <Upload size={13} color="white" />
                                <span className="text-white text-xs font-semibold">
                                    {uploading ? '...' : 'Adaugă'}
                                </span>
                            </button>
                        ) : (
                            <button onClick={() => setShowAddLink(true)}
                                className="flex items-center gap-1.5 rounded-xl px-3 py-1.5"
                                style={{ background: '#7C3AED' }}>
                                <Plus size={13} color="white" />
                                <span className="text-white text-xs font-semibold">Adaugă</span>
                            </button>
                        )}
                    </div>
                </div>
                <div className="flex items-center gap-2 rounded-2xl bg-[#F8F7FF] px-3 py-2">
                    <Search size={14} color="#9CA3AF" />
                    <input value={search} onChange={e => setSearch(e.target.value)}
                        placeholder={tab === 'files' ? 'Caută fișiere...' : 'Caută linkuri...'}
                        className="flex-1 text-xs bg-transparent text-gray-700 placeholder-gray-400 outline-none" />
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6" style={{ scrollbarWidth: 'none' }}>
                {/* Subject filter */}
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
                ) : tab === 'files' ? (
                    <>
                        <p className="text-gray-400 text-xs mb-3">
                            {filteredMaterials.length} {filteredMaterials.length === 1 ? 'fișier' : 'fișiere'}
                        </p>
                        {filteredMaterials.length === 0 ? (
                            <EmptyState
                                icon={<Upload size={24} color="#7C3AED" />}
                                text="Niciun fișier"
                                sub="Apasă Adaugă pentru a importa un fișier din telefon"
                            />
                        ) : (
                            <div className="space-y-2.5">
                                {filteredMaterials.map(m => {
                                    const label = mimeToLabel(m.mimeType);
                                    const fc = mimeColor(label);
                                    const Icon = FILE_ICON[label] ?? File;
                                    const sub = subjectById(m.subjectId);
                                    return (
                                        <div key={m.id} className="bg-white rounded-2xl px-4 py-3 flex items-center gap-3"
                                            style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
                                            <button onClick={() => handleOpenFile(m.id)}
                                                className="flex flex-col items-center justify-center rounded-xl shrink-0"
                                                style={{ width: 44, height: 44, background: fc.bg }}>
                                                <Icon size={18} color={fc.color} />
                                                <span style={{ fontSize: 8, color: fc.color, fontWeight: 700, marginTop: 1 }}>{label}</span>
                                            </button>
                                            <button onClick={() => handleOpenFile(m.id)} className="flex-1 min-w-0 text-left">
                                                <p className="text-[#1E1B4B] text-xs font-semibold truncate">{m.title}</p>
                                                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                                    {sub && (
                                                        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
                                                            style={{ background: sub.bg, color: sub.color }}>
                                                            {sub.abbreviation}
                                                        </span>
                                                    )}
                                                    <span className="text-[10px] text-gray-400">{fmtSize(m.sizeBytes)}</span>
                                                    <span className="text-gray-300 text-[10px]">·</span>
                                                    <span className="text-[10px] text-gray-400">{fmtDate(m.createdAt)}</span>
                                                </div>
                                            </button>
                                            <button onClick={() => handleDeleteMaterial(m.id)} className="p-1.5 shrink-0">
                                                <Trash2 size={15} color="#D1D5DB" />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <p className="text-gray-400 text-xs mb-3">
                            {filteredLinks.length} {filteredLinks.length === 1 ? 'link' : 'linkuri'}
                        </p>
                        {filteredLinks.length === 0 ? (
                            <EmptyState
                                icon={<Link2 size={24} color="#7C3AED" />}
                                text="Niciun link"
                                sub="Apasă Adaugă pentru a salva un link util"
                            />
                        ) : (
                            <div className="space-y-2.5">
                                {filteredLinks.map(l => {
                                    const sub = subjectById(l.subjectId);
                                    return (
                                        <div key={l.id} className="bg-white rounded-2xl px-4 py-3 flex items-start gap-3"
                                            style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
                                            <div className="flex items-center justify-center rounded-xl shrink-0 mt-0.5"
                                                style={{ width: 36, height: 36, background: '#EDE9FE' }}>
                                                <Link2 size={16} color="#7C3AED" />
                                            </div>
                                            <a href={l.url} target="_blank" rel="noreferrer" className="flex-1 min-w-0">
                                                <p className="text-[#1E1B4B] text-xs font-semibold truncate">{l.title}</p>
                                                <p className="text-violet-500 text-[10px] truncate mt-0.5">{l.url}</p>
                                                {l.description ? (
                                                    <p className="text-gray-400 text-[10px] mt-1 leading-snug line-clamp-2">{l.description}</p>
                                                ) : null}
                                                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                                    {sub && (
                                                        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
                                                            style={{ background: sub.bg, color: sub.color }}>
                                                            {sub.abbreviation}
                                                        </span>
                                                    )}
                                                    <span className="text-[10px] text-gray-400">{fmtDate(l.createdAt)}</span>
                                                </div>
                                            </a>
                                            <div className="flex flex-col gap-1 shrink-0">
                                                <a href={l.url} target="_blank" rel="noreferrer" className="p-1.5">
                                                    <ExternalLink size={14} color="#9CA3AF" />
                                                </a>
                                                <button onClick={() => handleDeleteLink(l.id)} className="p-1.5">
                                                    <Trash2 size={14} color="#D1D5DB" />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Pick subject before file */}
            {showPickSubject && (
                <div className="fixed inset-0 z-40 flex items-end" style={{ background: 'rgba(0,0,0,0.4)' }}
                    onClick={() => setShowPickSubject(false)}>
                    <div className="w-full bg-white rounded-t-3xl p-6 space-y-4"
                        onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <p className="text-[#1E1B4B] text-sm font-bold">Selectează materia</p>
                            <button onClick={() => setShowPickSubject(false)}><X size={18} color="#9CA3AF" /></button>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                            <button onClick={() => { setPendingFileSubjectId(0); }}
                                className="rounded-full px-3 py-1.5 text-xs transition-all"
                                style={{
                                    background: pendingFileSubjectId === 0 ? '#7C3AED' : '#F3F4F6',
                                    color: pendingFileSubjectId === 0 ? 'white' : '#6B7280',
                                    fontWeight: pendingFileSubjectId === 0 ? 600 : 400,
                                }}>
                                Niciuna
                            </button>
                            {subjects.map(s => (
                                <button key={s.id} onClick={() => setPendingFileSubjectId(s.id)}
                                    className="rounded-full px-3 py-1.5 text-xs transition-all"
                                    style={{
                                        background: pendingFileSubjectId === s.id ? s.color : s.bg,
                                        color: pendingFileSubjectId === s.id ? 'white' : s.color,
                                        fontWeight: pendingFileSubjectId === s.id ? 600 : 400,
                                    }}>
                                    {s.abbreviation || s.name}
                                </button>
                            ))}
                        </div>
                        <button onClick={() => handlePickFile(pendingFileSubjectId)}
                            className="w-full rounded-xl py-3 text-sm font-semibold text-white"
                            style={{ background: '#7C3AED' }}>
                            Alege fișier
                        </button>
                    </div>
                </div>
            )}

            {/* Add link sheet */}
            {showAddLink && (
                <div className="fixed inset-0 z-40 flex items-end" style={{ background: 'rgba(0,0,0,0.4)' }}
                    onClick={() => setShowAddLink(false)}>
                    <div className="w-full bg-white rounded-t-3xl p-6 space-y-4"
                        onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <p className="text-[#1E1B4B] text-sm font-bold">Link nou</p>
                            <button onClick={() => setShowAddLink(false)}><X size={18} color="#9CA3AF" /></button>
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">URL *</label>
                            <input value={linkForm.url} onChange={e => setLinkForm(f => ({ ...f, url: e.target.value }))}
                                placeholder="https://..."
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-indigo-400" />
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Titlu</label>
                            <input value={linkForm.title} onChange={e => setLinkForm(f => ({ ...f, title: e.target.value }))}
                                placeholder="ex: Curs 5 – Slide-uri"
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-indigo-400" />
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Descriere</label>
                            <input value={linkForm.description} onChange={e => setLinkForm(f => ({ ...f, description: e.target.value }))}
                                placeholder="Opțional"
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-indigo-400" />
                        </div>

                        {subjects.length > 0 && (
                            <div>
                                <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Materie</label>
                                <div className="flex gap-2 flex-wrap">
                                    <button onClick={() => setLinkForm(f => ({ ...f, subjectId: 0 }))}
                                        className="rounded-full px-3 py-1.5 text-xs transition-all"
                                        style={{
                                            background: linkForm.subjectId === 0 ? '#7C3AED' : '#F3F4F6',
                                            color: linkForm.subjectId === 0 ? 'white' : '#6B7280',
                                            fontWeight: linkForm.subjectId === 0 ? 600 : 400,
                                        }}>
                                        Niciuna
                                    </button>
                                    {subjects.map(s => (
                                        <button key={s.id} onClick={() => setLinkForm(f => ({ ...f, subjectId: s.id }))}
                                            className="rounded-full px-3 py-1.5 text-xs transition-all"
                                            style={{
                                                background: linkForm.subjectId === s.id ? s.color : s.bg,
                                                color: linkForm.subjectId === s.id ? 'white' : s.color,
                                                fontWeight: linkForm.subjectId === s.id ? 600 : 400,
                                            }}>
                                            {s.abbreviation || s.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <button onClick={handleAddLink} disabled={!linkForm.url.trim()}
                            className="w-full rounded-xl py-3 text-sm font-semibold text-white disabled:opacity-50"
                            style={{ background: '#7C3AED' }}>
                            Salvează link
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

function EmptyState({ icon, text, sub }: { icon: React.ReactNode; text: string; sub: string }) {
    return (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="flex items-center justify-center rounded-full" style={{ width: 56, height: 56, background: '#EDE9FE' }}>
                {icon}
            </div>
            <p className="text-gray-500 text-sm font-medium">{text}</p>
            <p className="text-gray-400 text-xs text-center px-8">{sub}</p>
        </div>
    );
}
