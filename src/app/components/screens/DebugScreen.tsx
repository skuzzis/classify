import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { Debug, DbInfo, UserListItem } from '../../lib/debug';
import { saveSession, clearSession } from '../../lib/auth';
import {
    Trash2,
    RefreshCw,
    Users,
    LogIn,
    Database,
    AlertTriangle,
    ChevronLeft,
} from 'lucide-react';

export function DebugScreen() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [dbInfo, setDbInfo] = useState<DbInfo | null>(null);
    const [users, setUsers] = useState<UserListItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ msg: string; ok: boolean } | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);

    const flash = (msg: string, ok = true) => {
        setStatus({ msg, ok });
        setTimeout(() => setStatus(null), 3000);
    };

    const refresh = useCallback(async () => {
        setLoading(true);
        try {
            const [info, list] = await Promise.all([
                Debug.getDatabaseInfo(),
                Debug.listUsers(),
            ]);
            setDbInfo(info);
            setUsers(list.users);
        } catch (e: any) {
            flash(e?.message ?? 'Failed to load', false);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { refresh(); }, [refresh]);

    async function handleDeleteDb() {
        if (!confirmDelete) { setConfirmDelete(true); return; }
        setConfirmDelete(false);
        setLoading(true);
        try {
            await Debug.deleteDatabase();
            logout();
            flash('Database deleted — app will reseed on next launch');
            setTimeout(() => navigate('/login', { replace: true }), 1500);
        } catch (e: any) {
            flash(e?.message ?? 'Delete failed', false);
        } finally {
            setLoading(false);
        }
    }

    async function handleSwitch(u: UserListItem) {
        setLoading(true);
        try {
            const fullUser = await Debug.switchAccount({ id: u.id });
            clearSession();
            saveSession(fullUser);
            window.location.hash = '/';
            window.location.reload();
        } catch (e: any) {
            flash(e?.message ?? 'Switch failed', false);
            setLoading(false);
        }
    }

    const Row = ({ label, value }: { label: string; value: string | number }) => (
        <div className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
            <span className="text-xs text-gray-500">{label}</span>
            <span className="text-xs font-mono font-semibold text-gray-800">{value}</span>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 pb-8">
            {/* Header */}
            <div
                className="px-4 pt-2 pb-4 flex items-center gap-3"
                style={{ background: 'linear-gradient(135deg,#111827 0%,#1F2937 100%)' }}
            >
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center justify-center rounded-full bg-white/10"
                    style={{ width: 36, height: 36 }}
                >
                    <ChevronLeft size={18} color="white" />
                </button>
                <div>
                    <h1 className="text-white font-bold text-base">Debug Panel</h1>
                    <p className="text-white/50 text-[10px]">Internal use only</p>
                </div>
                <button
                    onClick={refresh}
                    disabled={loading}
                    className="ml-auto flex items-center justify-center rounded-full bg-white/10"
                    style={{ width: 36, height: 36 }}
                >
                    <RefreshCw size={15} color="white" className={loading ? 'animate-spin' : ''} />
                </button>
            </div>

            {/* Status toast */}
            {status && (
                <div
                    className="mx-4 mt-3 rounded-xl px-4 py-3 text-xs font-medium"
                    style={{ background: status.ok ? '#DCFCE7' : '#FEE2E2', color: status.ok ? '#166534' : '#991B1B' }}
                >
                    {!status.ok && '⚠ '}{status.msg}
                </div>
            )}

            <div className="px-4 mt-4 space-y-4">
                {/* Current session */}
                <div className="rounded-2xl bg-white p-4" style={{ boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Current Session</p>
                    {user ? (
                        <>
                            <Row label="ID" value={user.id} />
                            <Row label="Name" value={user.name} />
                            <Row label="Email" value={user.email} />
                            <Row label="Handle" value={`@${user.handle}`} />
                            <Row label="Last seen" value={new Date(user.lastSeen).toLocaleTimeString()} />
                        </>
                    ) : (
                        <p className="text-xs text-gray-400">No active session</p>
                    )}
                </div>

                {/* DB info */}
                <div className="rounded-2xl bg-white p-4" style={{ boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
                    <div className="flex items-center gap-2 mb-3">
                        <Database size={14} className="text-indigo-500" />
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Database</p>
                    </div>
                    {dbInfo ? (
                        <>
                            <Row label="File" value={dbInfo.dbName} />
                            <Row label="Version" value={dbInfo.dbVersion} />
                            <Row label="Users" value={dbInfo.userCount} />
                            <Row label="Notes" value={dbInfo.noteCount} />
                            <Row label="Subjects" value={dbInfo.subjectCount} />
                        </>
                    ) : (
                        <p className="text-xs text-gray-400">Loading…</p>
                    )}
                </div>

                {/* Users / switch account */}
                <div className="rounded-2xl bg-white p-4" style={{ boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
                    <div className="flex items-center gap-2 mb-3">
                        <Users size={14} className="text-indigo-500" />
                        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Switch Account</p>
                    </div>
                    {users.length === 0 ? (
                        <p className="text-xs text-gray-400">No users found</p>
                    ) : (
                        <div className="space-y-2">
                            {users.map((u) => {
                                const active = u.id === user?.id;
                                return (
                                    <div
                                        key={u.id}
                                        className="flex items-center gap-3 rounded-xl px-3 py-2.5"
                                        style={{ background: active ? '#EEF2FF' : '#F9FAFB' }}
                                    >
                                        <div
                                            className="flex items-center justify-center rounded-full text-white text-xs font-bold shrink-0"
                                            style={{
                                                width: 34,
                                                height: 34,
                                                background: active ? '#4F46E5' : '#6B7280',
                                            }}
                                        >
                                            {u.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-semibold text-gray-800 truncate">{u.name}</p>
                                            <p className="text-[10px] text-gray-400 truncate">{u.email}</p>
                                            <p className="text-[10px] text-indigo-400 font-mono">@{u.handle}</p>
                                        </div>
                                        {active ? (
                                            <span className="text-[10px] font-semibold text-indigo-500 bg-indigo-100 rounded-full px-2 py-0.5">
                                                activ
                                            </span>
                                        ) : (
                                            <button
                                                onClick={() => handleSwitch(u)}
                                                disabled={loading}
                                                className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold text-white"
                                                style={{ background: '#4F46E5' }}
                                            >
                                                <LogIn size={10} />
                                                Login
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Danger zone */}
                <div className="rounded-2xl bg-white p-4" style={{ boxShadow: '0 2px 12px rgba(0,0,0,0.06)', border: '1px solid #FEE2E2' }}>
                    <div className="flex items-center gap-2 mb-3">
                        <AlertTriangle size={14} className="text-red-500" />
                        <p className="text-[10px] font-semibold text-red-400 uppercase tracking-wider">Danger Zone</p>
                    </div>
                    <p className="text-[11px] text-gray-500 mb-3">
                        Deleting the database removes all data. The app will re-seed the 2 default users on next launch.
                    </p>
                    <button
                        onClick={handleDeleteDb}
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-semibold"
                        style={{
                            background: confirmDelete ? '#EF4444' : '#FEF2F2',
                            color: confirmDelete ? 'white' : '#EF4444',
                        }}
                    >
                        <Trash2 size={14} />
                        {confirmDelete ? 'Apasă din nou pentru confirmare' : 'Șterge baza de date'}
                    </button>
                    {confirmDelete && (
                        <button
                            onClick={() => setConfirmDelete(false)}
                            className="w-full mt-2 text-xs text-gray-400 py-1"
                        >
                            Anulează
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
