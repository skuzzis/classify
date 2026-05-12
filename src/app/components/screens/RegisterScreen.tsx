import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { Eye, EyeOff, UserPlus, GraduationCap, BookOpen } from 'lucide-react';

const YEARS = [1, 2, 3, 4, 5, 6];
const SEMESTERS = [1, 2];

export function RegisterScreen() {
    const { register } = useAuth();
    const navigate = useNavigate();

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState<'student' | 'teacher'>('student');
    const [year, setYear] = useState(1);
    const [semester, setSemester] = useState(1);
    const [showPw, setShowPw] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setError('');
        if (password.length < 6) {
            setError('Parola trebuie să aibă cel puțin 6 caractere');
            return;
        }
        setLoading(true);
        try {
            await register(name, email, password, role, year, semester);
            navigate('/');
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Înregistrare eșuată');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(145deg,#1E1B4B 0%,#4F46E5 100%)' }}>
            <div className="flex flex-col items-center pt-14 pb-6 px-6">
                <div className="flex items-center justify-center rounded-2xl mb-4"
                    style={{ width: 64, height: 64, background: 'rgba(255,255,255,0.15)' }}>
                    <span style={{ fontSize: 32 }}>📚</span>
                </div>
                <h1 className="text-white text-2xl font-bold">Classify</h1>
                <p className="text-white/60 text-sm mt-1">Creează un cont nou</p>
            </div>

            <div className="flex-1 bg-white rounded-t-3xl px-6 pt-8 pb-10">
                <form onSubmit={handleSubmit} className="space-y-4">

                    {/* Role picker */}
                    <div>
                        <label className="text-xs font-semibold text-[#1E1B4B] mb-2 block">Tip cont</label>
                        <div className="grid grid-cols-2 gap-2">
                            {(['student', 'teacher'] as const).map(r => (
                                <button type="button" key={r} onClick={() => setRole(r)}
                                    className="flex flex-col items-center gap-1.5 rounded-2xl py-3 px-2 border-2 transition-all"
                                    style={{
                                        borderColor: role === r ? '#7C3AED' : '#E5E7EB',
                                        background: role === r ? '#F5F3FF' : 'white',
                                    }}>
                                    {r === 'student'
                                        ? <BookOpen size={20} style={{ color: role === r ? '#7C3AED' : '#9CA3AF' }} />
                                        : <GraduationCap size={20} style={{ color: role === r ? '#7C3AED' : '#9CA3AF' }} />}
                                    <span className="text-xs font-semibold"
                                        style={{ color: role === r ? '#7C3AED' : '#6B7280' }}>
                                        {r === 'student' ? 'Student' : 'Profesor'}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Nume complet</label>
                        <input type="text" value={name} onChange={e => setName(e.target.value)}
                            placeholder={role === 'teacher' ? 'Prof. Ionescu Maria' : 'Alexandru Popescu'}
                            required minLength={2}
                            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-400 transition" />
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Email</label>
                        <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                            placeholder="exemplu@email.com" required
                            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-400 transition" />
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Parolă</label>
                        <div className="relative">
                            <input type={showPw ? 'text' : 'password'} value={password}
                                onChange={e => setPassword(e.target.value)}
                                placeholder="••••••••" required
                                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 pr-11 text-sm outline-none focus:border-indigo-400 transition" />
                            <button type="button" onClick={() => setShowPw(!showPw)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                        <p className="text-[10px] text-gray-400 mt-1 ml-1">Minim 6 caractere</p>
                    </div>

                    {/* Year + semester for students */}
                    {role === 'student' && (
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">An</label>
                                <div className="flex gap-1 flex-wrap">
                                    {YEARS.map(y => (
                                        <button type="button" key={y} onClick={() => setYear(y)}
                                            className="w-8 h-8 rounded-lg text-xs font-bold transition-all"
                                            style={{
                                                background: year === y ? '#7C3AED' : '#F3F4F6',
                                                color: year === y ? 'white' : '#6B7280',
                                            }}>{y}</button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-[#1E1B4B] mb-1.5 block">Semestru</label>
                                <div className="flex gap-1">
                                    {SEMESTERS.map(s => (
                                        <button type="button" key={s} onClick={() => setSemester(s)}
                                            className="w-8 h-8 rounded-lg text-xs font-bold transition-all"
                                            style={{
                                                background: semester === s ? '#7C3AED' : '#F3F4F6',
                                                color: semester === s ? 'white' : '#6B7280',
                                            }}>{s}</button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {error && (
                        <p className="text-red-500 text-xs bg-red-50 rounded-xl px-4 py-2.5">{error}</p>
                    )}

                    <button type="submit" disabled={loading}
                        className="w-full flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white transition disabled:opacity-60"
                        style={{ background: 'linear-gradient(135deg,#4F46E5,#7C3AED)' }}>
                        <UserPlus size={16} />
                        {loading ? 'Se creează contul...' : 'Înregistrare'}
                    </button>
                </form>

                <p className="text-center text-xs text-gray-500 mt-6">
                    Ai deja cont?{' '}
                    <Link to="/login" className="font-semibold text-indigo-600">Conectează-te</Link>
                </p>
            </div>
        </div>
    );
}
