import { useState } from 'react';
import {
  Plus,
  Users,
  Clock,
  X,
  Play,
  Square,
  ClipboardList,
  ChevronRight,
  Zap,
} from 'lucide-react';
import { AttendanceQR } from '../AttendanceQR';

const AVATARS = [
  'https://images.unsplash.com/photo-1584012961499-2147c0b3cf0d?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=40',
  'https://images.unsplash.com/photo-1544168190-79c17527004f?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=40',
  'https://images.unsplash.com/photo-1762438136720-137b802248d0?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=40',
];

type Member = { name: string; avatar: string; online: boolean };

type Group = {
  id: number;
  name: string;
  subject: string;
  subjectColor: string;
  subjectBg: string;
  members: Member[];
  isLive: boolean;
  sessionDuration?: string;
  lastActivity: string;
  description: string;
};

const groups: Group[] = [
  {
    id: 1,
    name: 'ASD – Exam Prep',
    subject: 'ASD',
    subjectColor: '#7C3AED',
    subjectBg: '#EDE9FE',
    members: [
      { name: 'Maria P.', avatar: AVATARS[0], online: true },
      { name: 'Andrei M.', avatar: AVATARS[1], online: true },
      { name: 'Ion V.', avatar: AVATARS[2], online: true },
      { name: 'Ana S.', avatar: AVATARS[0], online: false },
      { name: 'Radu T.', avatar: AVATARS[1], online: true },
      { name: 'Mihai D.', avatar: AVATARS[2], online: false },
    ],
    isLive: true,
    sessionDuration: '01:23:45',
    lastActivity: 'acum 2 min',
    description: 'Pregătim examenul final – arbori, grafuri, sortări.',
  },
  {
    id: 2,
    name: 'BD Project Team',
    subject: 'BD',
    subjectColor: '#2563EB',
    subjectBg: '#EFF6FF',
    members: [
      { name: 'Andrei M.', avatar: AVATARS[1], online: false },
      { name: 'Ion V.', avatar: AVATARS[2], online: false },
      { name: 'Ana S.', avatar: AVATARS[0], online: false },
      { name: 'Radu T.', avatar: AVATARS[1], online: false },
    ],
    isLive: false,
    lastActivity: 'acum 2 ore',
    description: 'Proiect semestrial BD – ER, normalizare, implementare.',
  },
  {
    id: 3,
    name: 'Web Dev Squad',
    subject: 'PW',
    subjectColor: '#D97706',
    subjectBg: '#FFFBEB',
    members: [
      { name: 'Maria P.', avatar: AVATARS[0], online: true },
      { name: 'Mihai D.', avatar: AVATARS[2], online: false },
      { name: 'Ana S.', avatar: AVATARS[0], online: false },
    ],
    isLive: false,
    lastActivity: 'ieri',
    description: 'Proiect de programare web – React & Node.',
  },
];

export function GroupsScreen() {
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);
  const [sessionNotes, setSessionNotes] = useState('');

  // Attendance QR full-screen
  if (showQR && selectedGroup) {
    return (
      <AttendanceQR
        group={selectedGroup}
        onClose={() => setShowQR(false)}
      />
    );
  }

  // Group detail
  if (selectedGroup) {
    return (
      <div className="flex flex-col h-full bg-[#F8F7FF]">
        {/* Header */}
        <div
          className="px-5 pt-3 pb-5"
          style={{
            background: selectedGroup.subjectColor,
            borderBottomLeftRadius: 28,
            borderBottomRightRadius: 28,
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => { setSelectedGroup(null); setSessionActive(false); }}
                className="flex items-center justify-center rounded-full bg-white/20"
                style={{ width: 32, height: 32 }}
              >
                <X size={16} color="white" />
              </button>
              <div>
                <p className="text-white text-sm" style={{ fontWeight: 700 }}>{selectedGroup.name}</p>
                <p className="text-white/60 text-[10px]">{selectedGroup.members.length} membri</p>
              </div>
            </div>
            {selectedGroup.isLive && (
              <span
                className="text-white text-[10px] bg-white/20 rounded-full px-2.5 py-1"
                style={{ fontWeight: 700 }}
              >
                ● LIVE
              </span>
            )}
          </div>

          {/* Member avatars */}
          <div className="flex items-center gap-1.5">
            {selectedGroup.members.slice(0, 6).map((m, i) => (
              <div key={i} className="relative">
                <img
                  src={m.avatar}
                  alt={m.name}
                  className="rounded-full object-cover border-2 border-white/30"
                  style={{ width: 30, height: 30 }}
                />
                {m.online && (
                  <div
                    className="absolute bottom-0 right-0 rounded-full border-2 border-white"
                    style={{ width: 7, height: 7, background: '#22C55E' }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6 space-y-3" style={{ scrollbarWidth: 'none' }}>
          {/* Action buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Presence QR */}
            <button
              onClick={() => setShowQR(true)}
              className="flex items-center gap-3 bg-white rounded-2xl px-4 py-3.5"
              style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
            >
              <div
                className="flex items-center justify-center rounded-xl shrink-0"
                style={{ width: 36, height: 36, background: selectedGroup.subjectBg }}
              >
                <ClipboardList size={18} style={{ color: selectedGroup.subjectColor }} />
              </div>
              <div className="text-left">
                <p className="text-[#1E1B4B] text-xs" style={{ fontWeight: 600 }}>Prezență</p>
                <p className="text-gray-400 text-[10px]">QR code</p>
              </div>
            </button>

            {/* Session toggle */}
            <button
              onClick={() => setSessionActive((v) => !v)}
              className="flex items-center gap-3 bg-white rounded-2xl px-4 py-3.5"
              style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
            >
              <div
                className="flex items-center justify-center rounded-xl shrink-0"
                style={{
                  width: 36,
                  height: 36,
                  background: sessionActive ? '#FEF2F2' : selectedGroup.subjectBg,
                }}
              >
                {sessionActive ? (
                  <Square size={16} color="#EF4444" fill="#EF4444" />
                ) : (
                  <Play size={16} style={{ color: selectedGroup.subjectColor }} />
                )}
              </div>
              <div className="text-left">
                <p className="text-[#1E1B4B] text-xs" style={{ fontWeight: 600 }}>
                  {sessionActive ? 'Stop' : 'Start'}
                </p>
                <p className="text-gray-400 text-[10px]">sesiune</p>
              </div>
            </button>
          </div>

          {/* Live session note */}
          {sessionActive && (
            <div
              className="bg-white rounded-2xl p-3.5"
              style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
            >
              <div className="flex items-center gap-2 mb-2.5">
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <p className="text-[#1E1B4B] text-xs" style={{ fontWeight: 600 }}>Sesiune activă</p>
                <span className="ml-auto text-xs text-gray-400 tabular-nums">00:12:43</span>
                <Zap size={13} color="#F59E0B" />
              </div>
              <textarea
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                placeholder="Notează ce se lucrează astăzi..."
                className="w-full text-xs text-gray-600 placeholder-gray-300 outline-none resize-none bg-gray-50 rounded-xl p-2.5"
                rows={3}
              />
            </div>
          )}

          {/* Description */}
          <div
            className="bg-white rounded-2xl px-4 py-3.5"
            style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
          >
            <p className="text-xs text-[#1E1B4B] mb-1" style={{ fontWeight: 600 }}>Despre</p>
            <p className="text-xs text-gray-500 leading-relaxed">{selectedGroup.description}</p>
          </div>

          {/* Members list */}
          <div
            className="bg-white rounded-2xl px-4 py-3.5"
            style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
          >
            <p className="text-xs text-[#1E1B4B] mb-3" style={{ fontWeight: 600 }}>
              Membri ({selectedGroup.members.length})
            </p>
            <div className="space-y-3">
              {selectedGroup.members.map((m, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <div className="relative shrink-0">
                    <img
                      src={m.avatar}
                      alt={m.name}
                      className="rounded-full object-cover"
                      style={{ width: 30, height: 30 }}
                    />
                    {m.online && (
                      <div
                        className="absolute bottom-0 right-0 rounded-full bg-green-400 border-2 border-white"
                        style={{ width: 7, height: 7 }}
                      />
                    )}
                  </div>
                  <p className="flex-1 text-xs text-[#1E1B4B]" style={{ fontWeight: 500 }}>{m.name}</p>
                  <span
                    className="text-[9px] px-2 py-0.5 rounded-full"
                    style={{
                      background: m.online ? '#DCFCE7' : '#F3F4F6',
                      color: m.online ? '#16A34A' : '#9CA3AF',
                      fontWeight: 600,
                    }}
                  >
                    {m.online ? 'Online' : 'Offline'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Groups list
  return (
    <div className="flex flex-col h-full bg-[#F8F7FF]">
      {/* Header */}
      <div
        className="bg-white px-5 pt-3 pb-4"
        style={{ boxShadow: '0 1px 0 #F0EDFF' }}
      >
        <div className="flex items-center justify-between">
          <h1 className="text-[#1E1B4B] text-base" style={{ fontWeight: 600 }}>Grupuri</h1>
          <button
            className="flex items-center gap-1.5 rounded-xl px-3 py-1.5"
            style={{ background: '#EDE9FE' }}
          >
            <Plus size={13} color="#7C3AED" />
            <span className="text-[#7C3AED] text-xs" style={{ fontWeight: 600 }}>Nou</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6 space-y-2.5" style={{ scrollbarWidth: 'none' }}>
        {/* Live badge row */}
        {groups.some((g) => g.isLive) && (
          <div className="flex items-center gap-1.5 mb-1">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs text-green-600" style={{ fontWeight: 600 }}>
              {groups.filter((g) => g.isLive).length} sesiune activă
            </span>
          </div>
        )}

        {groups.map((group) => (
          <button
            key={group.id}
            onClick={() => setSelectedGroup(group)}
            className="w-full text-left bg-white rounded-2xl p-4"
            style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
          >
            <div className="flex items-center gap-3">
              {/* Icon */}
              <div
                className="flex items-center justify-center rounded-2xl shrink-0"
                style={{ width: 44, height: 44, background: group.subjectBg }}
              >
                <Users size={20} style={{ color: group.subjectColor }} />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-[#1E1B4B] text-xs truncate" style={{ fontWeight: 600 }}>
                    {group.name}
                  </p>
                  {group.isLive && (
                    <span
                      className="shrink-0 text-[9px] text-green-600 bg-green-50 rounded-full px-1.5 py-0.5"
                      style={{ fontWeight: 700 }}
                    >
                      ● LIVE
                    </span>
                  )}
                </div>
                <p className="text-gray-400 text-[10px] mt-0.5 truncate">{group.description}</p>

                <div className="flex items-center gap-3 mt-2">
                  {/* Stacked avatars */}
                  <div className="flex items-center">
                    {group.members.slice(0, 3).map((m, i) => (
                      <img
                        key={i}
                        src={m.avatar}
                        alt=""
                        className="rounded-full object-cover border-2 border-white"
                        style={{ width: 16, height: 16, marginLeft: i > 0 ? -5 : 0 }}
                      />
                    ))}
                    <span className="text-[10px] text-gray-400 ml-1.5">
                      {group.members.length}
                    </span>
                  </div>
                  <span className="flex items-center gap-0.5 text-[10px] text-gray-400">
                    <Clock size={9} /> {group.lastActivity}
                  </span>
                </div>
              </div>

              <ChevronRight size={15} color="#D1D5DB" />
            </div>
          </button>
        ))}

        {/* Presence history card */}
        <div
          className="bg-white rounded-2xl px-4 py-3.5 mt-1"
          style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
        >
          <p className="text-[#1E1B4B] text-xs mb-3" style={{ fontWeight: 600 }}>Prezențe recente</p>
          <div className="space-y-2.5">
            {[
              { group: 'ASD – Exam Prep', date: 'Azi, 10:00', present: 5, total: 6, color: '#7C3AED', bg: '#EDE9FE' },
              { group: 'BD Project Team', date: 'Ieri, 14:00', present: 4, total: 4, color: '#2563EB', bg: '#EFF6FF' },
            ].map((p, i) => (
              <div key={i} className="flex items-center gap-3">
                <div
                  className="flex items-center justify-center rounded-xl shrink-0"
                  style={{ width: 34, height: 34, background: p.bg }}
                >
                  <span className="text-[10px]" style={{ color: p.color, fontWeight: 700 }}>
                    {p.group.slice(0, 2)}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[#1E1B4B] text-xs truncate" style={{ fontWeight: 500 }}>{p.group}</p>
                  <p className="text-gray-400 text-[10px]">{p.date}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs" style={{ color: p.color, fontWeight: 700 }}>{p.present}/{p.total}</p>
                  <p className="text-[9px] text-gray-400">prezenți</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
