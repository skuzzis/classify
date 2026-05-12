import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { BadgesAPI, ALL_BADGES, BadgeKey } from '../../lib/badges';
import { Notes } from '../../lib/notes';
import { Materials } from '../../lib/materials';
import { Friends } from '../../lib/friends';
import { Recordings } from '../../lib/recordings';
import { useNavigate } from 'react-router';
import {
  Award,
  BookOpen,
  FolderOpen,
  Users,
  ChevronRight,
  Copy,
  Check,
} from 'lucide-react';

function initials(name: string): string {
  return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

export function ProfileScreen() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [debugTaps, setDebugTaps] = useState(0);
  const [earnedKeys, setEarnedKeys] = useState<Set<BadgeKey>>(new Set());
  const [counts, setCounts] = useState({ notes: 0, materials: 0, friends: 0, recordings: 0 });

  useEffect(() => {
    if (!user) return;
    BadgesAPI.getBadges({ userId: user.id })
      .then(({ badges }) => setEarnedKeys(new Set(badges.map(b => b.badgeKey as BadgeKey))))
      .catch(() => {});
    Promise.all([
      Notes.getNotes({ userId: user.id }).then(r => r.notes.length).catch(() => 0),
      Materials.getMaterials({ userId: user.id }).then(r => r.materials.length).catch(() => 0),
      Friends.getFriends({ userId: user.id }).then(r => r.friends.length).catch(() => 0),
      Recordings.getRecordings({ userId: user.id }).then(r => r.recordings.length).catch(() => 0),
    ]).then(([notes, materials, friends, recordings]) =>
      setCounts({ notes, materials, friends, recordings })
    );
  }, [user]);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  function handleDebugTap() {
    const next = debugTaps + 1;
    setDebugTaps(next);
    if (next >= 5) {
      setDebugTaps(0);
      navigate('/debug');
    }
  }

  const handle = user?.handle ? `@${user.handle}` : '@utilizator';

  const copyHandle = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const stats = [
    { label: 'Notițe', value: counts.notes, icon: BookOpen, color: '#7C3AED', bg: '#EDE9FE' },
    { label: 'Materiale', value: counts.materials, icon: FolderOpen, color: '#2563EB', bg: '#EFF6FF' },
    { label: 'Prieteni', value: counts.friends, icon: Users, color: '#059669', bg: '#ECFDF5' },
    { label: 'Sesiuni', value: counts.recordings, icon: Award, color: '#D97706', bg: '#FFFBEB' },
  ];

  return (
    <div className="pb-4">
      {/* Header */}
      <div
        className="px-5 pt-2 pb-5"
        style={{
          background: 'linear-gradient(145deg,#1E1B4B 0%,#4F46E5 100%)',
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-white text-lg font-bold">Profil</h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative">
            <div
              className="rounded-2xl border-2 border-white/30 flex items-center justify-center"
              style={{ width: 68, height: 68, background: 'rgba(255,255,255,0.18)' }}
            >
              <span className="text-white font-bold" style={{ fontSize: 22 }}>
                {initials(user?.name ?? '?')}
              </span>
            </div>
            <div
              className="absolute bottom-0 right-0 flex items-center justify-center rounded-full bg-green-400 border-2 border-white"
              style={{ width: 16, height: 16 }}
            />
          </div>
          <div className="flex-1">
            <p className="text-white text-base font-bold">{user?.name ?? 'Utilizator'}</p>
            <p className="text-white/60 text-xs">
              {user?.role === 'teacher'
                ? 'Profesor'
                : `Semestrul ${user?.semester ?? 1}, Anul ${user?.year ?? 1}`}
            </p>
            <div className="flex items-center gap-2 mt-2">
              <span className="flex items-center gap-1 bg-white/15 rounded-full px-2.5 py-1 text-[10px] text-white font-medium">
                {handle}
              </span>
              <button
                onClick={copyHandle}
                className="flex items-center justify-center rounded-full bg-white/15"
                style={{ width: 24, height: 24 }}
              >
                {copied ? <Check size={11} color="#4ADE80" /> : <Copy size={11} color="white" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 mt-5 space-y-4">
        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl bg-white p-4 flex items-center gap-3"
              style={{ boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
            >
              <div
                className="flex items-center justify-center rounded-xl"
                style={{ width: 40, height: 40, background: stat.bg }}
              >
                <stat.icon size={18} style={{ color: stat.color }} />
              </div>
              <div>
                <p className="text-[#1E1B4B] text-lg font-bold leading-tight">{stat.value}</p>
                <p className="text-gray-400 text-[10px]">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Badges */}
        <div className="rounded-2xl bg-white p-4" style={{ boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[#1E1B4B] text-xs font-semibold">Badge-uri</p>
            <p className="text-[10px] text-gray-400">{earnedKeys.size}/{ALL_BADGES.length} câștigate</p>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {ALL_BADGES.map((badge) => {
              const earned = earnedKeys.has(badge.key);
              return (
                <div key={badge.key} className="flex flex-col items-center gap-1.5">
                  <div
                    className="flex items-center justify-center rounded-2xl transition-all"
                    style={{
                      width: 48, height: 48,
                      background: earned ? badge.bg : '#F3F4F6',
                      opacity: earned ? 1 : 0.45,
                    }}
                  >
                    <span style={{ fontSize: 20, filter: earned ? 'none' : 'grayscale(1)' }}>{badge.emoji}</span>
                  </div>
                  <span className="text-[9px] text-center leading-tight" style={{ color: earned ? '#374151' : '#9CA3AF' }}>
                    {badge.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Settings */}
        <div className="rounded-2xl bg-white overflow-hidden" style={{ boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3.5"
          >
            <span style={{ fontSize: 16 }}>🚪</span>
            <span className="flex-1 text-left text-xs font-medium" style={{ color: '#EF4444' }}>
              Ieșire din cont
            </span>
            <ChevronRight size={14} color="#D1D5DB" />
          </button>
        </div>

        {/* Hidden debug entry — tap 5 times */}
        <button onClick={handleDebugTap} className="w-full py-3 text-center">
          <span className="text-[10px] text-gray-300">
            Classify v1.0{debugTaps > 0 ? ` · ${5 - debugTaps}` : ''}
          </span>
        </button>
      </div>
    </div>
  );
}
