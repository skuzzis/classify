import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Auth, AuthUser, saveSession, loadSession, clearSession } from '../lib/auth';

interface AuthContextValue {
    user: AuthUser | null;
    loading: boolean;
    isTeacher: boolean;
    register: (name: string, email: string, password: string, role: 'student' | 'teacher', year?: number, semester?: number) => Promise<void>;
    login: (email: string, password: string) => Promise<void>;
    logout: () => void;
    updateSession: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const saved = loadSession();
        if (saved) {
            Auth.getUser({ id: saved.id })
                .then((fresh) => { setUser(fresh); saveSession(fresh); })
                .catch(() => { clearSession(); setUser(null); })
                .finally(() => setLoading(false));
        } else {
            setLoading(false);
        }
    }, []);

    async function register(name: string, email: string, password: string, role: 'student' | 'teacher', year = 1, semester = 1) {
        const u = await Auth.register({ name, email, password, role, year, semester });
        saveSession(u);
        setUser(u);
    }

    async function login(email: string, password: string) {
        const u = await Auth.login({ email, password });
        saveSession(u);
        setUser(u);
    }

    function logout() {
        clearSession();
        setUser(null);
    }

    function updateSession(updated: AuthUser) {
        saveSession(updated);
        setUser(updated);
    }

    const isTeacher = user?.role === 'teacher';

    return (
        <AuthContext.Provider value={{ user, loading, isTeacher, register, login, logout, updateSession }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
    return ctx;
}
