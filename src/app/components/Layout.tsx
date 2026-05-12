import { Outlet, useLocation, useNavigate } from 'react-router';
import {
    Home,
    CalendarDays,
    FolderOpen,
    GraduationCap,
    BookOpen,
    User,
    Users,
} from 'lucide-react';

const navItems = [
    { path: '/', icon: Home, label: 'Acasă' },
    { path: '/schedule', icon: CalendarDays, label: 'Orar' },
    { path: '/materials', icon: FolderOpen, label: 'Materiale' },
    { path: '/subjects', icon: GraduationCap, label: 'Materii' },
    { path: '/notes', icon: BookOpen, label: 'Notițe' },
    { path: '/friends', icon: Users, label: 'Prieteni' },
    { path: '/profile', icon: User, label: 'Profil' },
];

export function Layout() {
    const location = useLocation();
    const navigate = useNavigate();

    return (
        <div className="flex flex-col bg-[#F8F7FF]" style={{ width: '100vw', height: '100dvh' }}>
            {/* Screen Content */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden" style={{ scrollbarWidth: 'none' }}>
                <Outlet />
            </div>

            {/* Bottom Navigation */}
            <div
                className="flex items-center justify-around px-2 bg-white"
                style={{
                    borderTop: '1px solid rgba(109,40,217,0.08)',
                    paddingBottom: 'max(env(safe-area-inset-bottom), 10px)',
                    paddingTop: 10,
                    boxShadow: '0 -4px 24px rgba(109,40,217,0.08)',
                    flexShrink: 0,
                }}
            >
                {navItems.map((item) => {
                    const active = item.path === '/'
                        ? location.pathname === '/'
                        : location.pathname.startsWith(item.path);
                    return (
                        <button
                            key={item.path}
                            onClick={() => navigate(item.path)}
                            className="flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all"
                            style={{ minWidth: 48 }}
                        >
                            <div
                                className="flex items-center justify-center rounded-xl transition-all"
                                style={{
                                    width: 36,
                                    height: 28,
                                    background: active ? 'linear-gradient(135deg,#7C3AED,#4F46E5)' : 'transparent',
                                }}
                            >
                                <item.icon
                                    size={18}
                                    style={{ color: active ? '#ffffff' : '#9CA3AF', strokeWidth: active ? 2.5 : 1.8 }}
                                />
                            </div>
                            <span
                                className="text-[10px] transition-all"
                                style={{
                                    color: active ? '#7C3AED' : '#9CA3AF',
                                    fontWeight: active ? 600 : 400,
                                }}
                            >
                                {item.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
