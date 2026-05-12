import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { Eye, EyeOff, LogIn } from 'lucide-react';

export function LoginScreen() {
    const { login } = useAuth();
    const navigate = useNavigate();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPw, setShowPw] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await login(email, password);
            navigate('/');
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Invalid credentials');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(145deg,#1E1B4B 0%,#4F46E5 100%)' }}>
            {/* Logo area */}
            <div className="flex flex-col items-center pt-16 pb-8 px-6">
                <div
                    className="flex items-center justify-center rounded-2xl mb-4"
                    style={{ width: 64, height: 64, background: 'rgba(255,255,255,0.15)' }}
                >
                    <img src="/icon.png" alt="Classify" style={{ width: 48, height: 48, objectFit: 'contain' }} />
                </div>
                <h1 className="text-white text-2xl font-bold">Classify</h1>
                <p className="text-white/60 text-sm mt-1">Intră în contul tău</p>
            </div>

            {/* Card */}
            <div className="flex-1 bg-white rounded-t-3xl px-6 pt-8 pb-10">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Email</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="exemplu@email.com"
                            required
                            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition"
                        />
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Parolă</label>
                        <div className="relative">
                            <input
                                type={showPw ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                required
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 pr-11 text-sm text-gray-800 placeholder-gray-400 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPw(!showPw)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                            >
                                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <p className="text-red-500 text-xs bg-red-50 rounded-xl px-4 py-2.5">{error}</p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white transition disabled:opacity-60"
                        style={{ background: 'linear-gradient(135deg,#4F46E5,#7C3AED)' }}
                    >
                        <LogIn size={16} />
                        {loading ? 'Se încarcă...' : 'Conectare'}
                    </button>
                </form>

                <p className="text-center text-xs text-gray-500 mt-6">
                    Nu ai cont?{' '}
                    <Link to="/register" className="font-semibold text-indigo-600">
                        Înregistrează-te
                    </Link>
                </p>
            </div>
        </div>
    );
}
