import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { Schedule, ScheduleEntryRecord, dateToISOWeek, entryVisibleThisWeek, timeToMinutes } from '../../lib/schedule';
import { Notes } from '../../lib/notes';
import { Materials } from '../../lib/materials';
import { Friends } from '../../lib/friends';
import {
  QrCode, PenLine, Users, FolderOpen,
  ChevronRight, Clock, MapPin, CheckCircle2, Flame,
} from 'lucide-react';

function initials(name: string): string {
  return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function todayDow(): number {
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1; // 0=Mon
}

type EntryStatus = 'done' | 'active' | 'upcoming';

function entryStatus(entry: ScheduleEntryRecord): EntryStatus {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const start = timeToMinutes(entry.startTime);
  const end = timeToMinutes(entry.endTime);
  if (nowMin >= end) return 'done';
  if (nowMin >= start) return 'active';
  return 'upcoming';
}

const QUICK_ACTION_DEFS = [
  { id: 1, icon: QrCode,    label: 'Prezență',  color: '#7C3AED', bg: '#EDE9FE', path: '/presence', badgeKey: null },
  { id: 2, icon: PenLine,   label: 'Notițe',    color: '#059669', bg: '#ECFDF5', path: '/notes',     badgeKey: 'notes' as const },
  { id: 3, icon: Users,     label: 'Grupuri',   color: '#2563EB', bg: '#EFF6FF', path: '/friends',   badgeKey: 'unread' as const },
  { id: 4, icon: FolderOpen,label: 'Materiale', color: '#D97706', bg: '#FFFBEB', path: '/materials', badgeKey: 'materials' as const },
];

export function HomeScreen() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [todayEntries, setTodayEntries] = useState<ScheduleEntryRecord[]>([]);
  const [noteCount, setNoteCount] = useState(0);
  const [materialCount, setMaterialCount] = useState(0);
  const [unread, setUnread] = useState(0);
  const [todayMinutes, setTodayMinutes] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const dow = todayDow();
    const isoWeek = dateToISOWeek(new Date());

    Promise.all([
      Schedule.getEntries({ userId: user.id }),
      Notes.getNotes({ userId: user.id }),
      Materials.getMaterials({ userId: user.id }),
      Friends.getUnreadCount({ userId: user.id }),
    ]).then(([{ entries }, { notes }, { materials }, { count }]) => {
      const todays = entries
        .filter(e => Number(e.dayOfWeek) === dow && entryVisibleThisWeek(e, isoWeek))
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
      setTodayEntries(todays);

      // total scheduled minutes today
      const mins = todays.reduce((sum, e) => sum + timeToMinutes(e.endTime) - timeToMinutes(e.startTime), 0);
      setTodayMinutes(mins);

      setNoteCount(notes.length);
      setMaterialCount(materials.length);
      setUnread(count);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [user]);

  const today = new Date();
  const dayNames = ['Duminică', 'Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă'];
  const monthNames = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const dayLabel = `${dayNames[today.getDay()]}, ${today.getDate()} ${monthNames[today.getMonth()]}`;

  const hoursLabel = todayMinutes > 0
    ? `${Math.round(todayMinutes / 60 * 10) / 10}h azi`
    : 'Liber azi';

  return (
    <div className="flex flex-col bg-[#F8F7FF] pb-6">
      {/* Header */}
      <div className="px-5 pt-3 pb-6"
        style={{ background: 'linear-gradient(145deg,#7C3AED 0%,#4F46E5 100%)', borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>

        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="rounded-full border-2 border-white/30 flex items-center justify-center shrink-0"
              style={{ width: 40, height: 40, background: 'rgba(255,255,255,0.18)' }}>
              <span className="text-white font-bold text-sm">{initials(user?.name ?? '?')}</span>
            </div>
            <div>
              <p className="text-white/70 text-xs">Bună ziua 👋</p>
              <p className="text-white text-sm font-semibold">{user?.name ?? 'Utilizator'}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-white/60 text-xs">{dayLabel}</p>
            <p className="text-white text-sm font-semibold mt-0.5">{hoursLabel}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-center">
              <span className="text-white text-xs font-bold">{noteCount}</span>
              <span className="text-white/50 text-[9px]">notițe</span>
            </div>
            <div className="w-px h-6 bg-white/20" />
            <div className="flex flex-col items-center">
              <span className="text-white text-xs font-bold">{materialCount}</span>
              <span className="text-white/50 text-[9px]">materiale</span>
            </div>
            <div className="w-px h-6 bg-white/20" />
            <div className="flex items-center gap-1.5 rounded-xl bg-white/15 px-2.5 py-1.5">
              <Flame size={13} color="#FCD34D" />
              <span className="text-white text-xs font-semibold">{todayEntries.length} cls</span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 mt-5 space-y-6">
        {/* Quick actions */}
        <div className="grid grid-cols-4 gap-3">
          {QUICK_ACTION_DEFS.map(a => {
            const badge = a.badgeKey === 'unread' ? unread
              : a.badgeKey === 'notes' ? noteCount
              : a.badgeKey === 'materials' ? materialCount
              : 0;
            return (
              <button key={a.id} onClick={() => navigate(a.path)} className="flex flex-col items-center gap-1.5">
                <div className="relative">
                  <div className="flex items-center justify-center rounded-2xl" style={{ width: 54, height: 50, background: a.bg }}>
                    <a.icon size={21} style={{ color: a.color }} />
                  </div>
                  {badge > 0 && (
                    <span className="absolute -top-1 -right-1 flex items-center justify-center rounded-full bg-red-500 text-white"
                      style={{ minWidth: 16, height: 16, fontSize: 8, fontWeight: 700, padding: '0 3px' }}>
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-gray-500">{a.label}</span>
              </button>
            );
          })}
        </div>

        {/* Today's schedule */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[#1E1B4B] text-sm font-semibold">Orarul de azi</h2>
            <button onClick={() => navigate('/schedule')} className="flex items-center gap-0.5 text-violet-600 text-xs">
              Toate <ChevronRight size={12} />
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-8">
              <div className="rounded-full w-5 h-5 border-2 border-violet-200 border-t-violet-600 animate-spin" />
            </div>
          ) : todayEntries.length === 0 ? (
            <div className="flex flex-col items-center py-8 gap-2 bg-white rounded-2xl"
              style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
              <span style={{ fontSize: 28 }}>🎉</span>
              <p className="text-sm font-semibold text-gray-700">Niciun curs azi</p>
              <p className="text-xs text-gray-400">Bucură-te de ziua liberă!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {todayEntries.map(entry => {
                const status = entryStatus(entry);
                return (
                  <div key={entry.id}
                    className="flex items-center gap-3 bg-white rounded-2xl px-3 py-3"
                    style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)', borderLeft: `3px solid ${entry.subjectColor}`, opacity: status === 'done' ? 0.55 : 1 }}>
                    <div className="flex items-center justify-center rounded-xl shrink-0"
                      style={{ width: 38, height: 38, background: entry.subjectBg }}>
                      <span className="text-xs font-bold" style={{ color: entry.subjectColor }}>
                        {entry.subjectName.split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 3)}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[#1E1B4B] text-xs font-semibold truncate">{entry.subjectName}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="flex items-center gap-0.5 text-[10px] text-gray-400">
                          <Clock size={9} /> {entry.startTime} – {entry.endTime}
                        </span>
                        {entry.room ? (
                          <span className="flex items-center gap-0.5 text-[10px] text-gray-400">
                            <MapPin size={9} /> {entry.room}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {status === 'active' && (
                      <span className="text-[9px] px-2 py-0.5 rounded-full shrink-0 font-bold"
                        style={{ background: '#DCFCE7', color: '#16A34A' }}>● Live</span>
                    )}
                    {status === 'done' && <CheckCircle2 size={15} color="#D1D5DB" />}
                    {status === 'upcoming' && (
                      <span className="text-[9px] px-2 py-0.5 rounded-full shrink-0 font-semibold"
                        style={{ background: entry.subjectBg, color: entry.subjectColor }}>
                        {entry.professor || 'Curs'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
