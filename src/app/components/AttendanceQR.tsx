import { useState, useEffect } from 'react';
import { ArrowLeft, RefreshCw, CheckCircle2, Clock } from 'lucide-react';

type Member = { name: string; avatar: string; online: boolean };

type Props = {
    group: {
        name: string;
        subject: string;
        subjectColor: string;
        subjectBg: string;
        members: Member[];
    };
    onClose: () => void;
};

function QRCodeSVG({ size = 160, color = '#1E1B4B' }: { size?: number; color?: string }) {
    const cellSize = size / 21;
    const pattern = [
        [1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
        [1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1],
        [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1],
        [1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1],
        [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 1],
        [1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1],
        [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1],
        [0, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0],
        [1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1],
        [0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0],
        [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1],
        [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        [1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
        [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
        [1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
        [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0],
        [1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 1, 0],
        [1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1],
        [1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0],
    ];
    return (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none">
            {pattern.map((row, ri) =>
                row.map((cell, ci) =>
                    cell ? (
                        <rect
                            key={`${ri}-${ci}`}
                            x={ci * cellSize}
                            y={ri * cellSize}
                            width={cellSize}
                            height={cellSize}
                            fill={color}
                        />
                    ) : null
                )
            )}
        </svg>
    );
}

const MOCK_SCANNED = [0, 1, 2]; // indices of members who "scanned"

export function AttendanceQR({ group, onClose }: Props) {
    const [timeLeft, setTimeLeft] = useState(600);
    const [generation, setGeneration] = useState(0);
    const [isExpired, setIsExpired] = useState(false);

    useEffect(() => {
        setTimeLeft(600);
        setIsExpired(false);
    }, [generation]);

    useEffect(() => {
        const interval = setInterval(() => {
            setTimeLeft((t) => {
                if (t <= 1) {
                    setIsExpired(true);
                    return 0;
                }
                return t - 1;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, [generation]);

    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    const sessionCode = `${group.subject}-${new Date().getFullYear()}-${String(generation + 1).padStart(3, '0')}`;
    const presentCount = MOCK_SCANNED.length;
    const totalCount = group.members.length;
    const progress = presentCount / totalCount;

    return (
        <div className="flex flex-col h-full bg-[#F8F7FF]">
            {/* Header */}
            <div
                className="flex items-center gap-3 px-5 pt-3 pb-4 bg-white"
                style={{ boxShadow: '0 1px 0 #F0EDFF' }}
            >
                <button onClick={onClose} className="p-1 -ml-1 shrink-0">
                    <ArrowLeft size={20} color="#1E1B4B" />
                </button>
                <div className="flex-1 min-w-0">
                    <p className="text-[#1E1B4B] text-sm" style={{ fontWeight: 600 }}>Foaie de Prezență</p>
                    <p className="text-gray-400 text-xs truncate">{group.name}</p>
                </div>
                <div
                    className="flex items-center gap-1.5 rounded-full px-2.5 py-1"
                    style={{ background: isExpired ? '#FEF2F2' : '#DCFCE7' }}
                >
                    <div
                        className="rounded-full"
                        style={{
                            width: 6,
                            height: 6,
                            background: isExpired ? '#EF4444' : '#22C55E',
                        }}
                    />
                    <span
                        className="text-[10px]"
                        style={{ color: isExpired ? '#EF4444' : '#16A34A', fontWeight: 700 }}
                    >
                        {isExpired ? 'EXPIRAT' : 'ACTIV'}
                    </span>
                </div>
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4" style={{ scrollbarWidth: 'none' }}>
                {/* QR Card */}
                <div
                    className="bg-white rounded-3xl p-5 flex flex-col items-center"
                    style={{ boxShadow: '0 2px 20px rgba(0,0,0,0.07)' }}
                >
                    {/* Timer row */}
                    <div className="flex items-center justify-between w-full mb-4">
                        <div className="flex items-center gap-1.5">
                            <Clock size={13} color="#9CA3AF" />
                            <span className="text-gray-400 text-xs">Expiră în</span>
                        </div>
                        <span
                            className="text-sm tabular-nums"
                            style={{ color: timeLeft < 60 ? '#EF4444' : '#1E1B4B', fontWeight: 700 }}
                        >
                            {pad(minutes)}:{pad(seconds)}
                        </span>
                    </div>

                    {/* QR Code */}
                    <div
                        className="rounded-2xl p-5 mb-4"
                        style={{
                            background: isExpired ? '#F3F4F6' : group.subjectBg,
                            filter: isExpired ? 'grayscale(1) opacity(0.4)' : 'none',
                            transition: 'filter 0.3s',
                        }}
                    >
                        <QRCodeSVG size={160} color={isExpired ? '#9CA3AF' : group.subjectColor} />
                    </div>

                    {/* Session code */}
                    <div className="text-center mb-1">
                        <p
                            className="text-base tracking-widest"
                            style={{ color: group.subjectColor, fontWeight: 700 }}
                        >
                            #{sessionCode}
                        </p>
                        <p className="text-gray-400 text-[11px] mt-1">Scanează cu UniFlow pentru prezență</p>
                    </div>
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-2 gap-3">
                    <div
                        className="bg-white rounded-2xl p-4 text-center"
                        style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
                    >
                        <p
                            className="text-2xl"
                            style={{ color: group.subjectColor, fontWeight: 700 }}
                        >
                            {presentCount}
                        </p>
                        <p className="text-gray-400 text-xs mt-0.5">prezenți</p>
                    </div>
                    <div
                        className="bg-white rounded-2xl p-4 text-center"
                        style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
                    >
                        <p className="text-2xl text-[#1E1B4B]" style={{ fontWeight: 700 }}>{totalCount}</p>
                        <p className="text-gray-400 text-xs mt-0.5">total</p>
                    </div>
                </div>

                {/* Progress bar */}
                <div className="bg-white rounded-2xl px-4 py-3" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[#1E1B4B] text-xs" style={{ fontWeight: 600 }}>Prezență</span>
                        <span className="text-xs" style={{ color: group.subjectColor, fontWeight: 700 }}>
                            {Math.round(progress * 100)}%
                        </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${progress * 100}%`, background: group.subjectColor }}
                        />
                    </div>
                </div>

                {/* Attendees */}
                <div className="bg-white rounded-2xl px-4 py-4" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
                    <p className="text-[#1E1B4B] text-xs mb-3" style={{ fontWeight: 600 }}>
                        Participanți ({presentCount}/{totalCount})
                    </p>
                    <div className="space-y-2.5">
                        {group.members.map((m, i) => {
                            const present = MOCK_SCANNED.includes(i);
                            return (
                                <div key={i} className="flex items-center gap-2.5">
                                    <div className="relative shrink-0">
                                        <img
                                            src={m.avatar}
                                            alt={m.name}
                                            className="rounded-full object-cover"
                                            style={{ width: 30, height: 30, opacity: present ? 1 : 0.45 }}
                                        />
                                    </div>
                                    <p
                                        className="flex-1 text-xs"
                                        style={{ color: present ? '#1E1B4B' : '#9CA3AF', fontWeight: present ? 500 : 400 }}
                                    >
                                        {m.name}
                                    </p>
                                    {present ? (
                                        <CheckCircle2 size={15} color="#22C55E" />
                                    ) : (
                                        <div
                                            className="rounded-full border-2 border-gray-200"
                                            style={{ width: 15, height: 15 }}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Refresh button */}
                <button
                    onClick={() => setGeneration((g) => g + 1)}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 text-white"
                    style={{ background: group.subjectColor, fontWeight: 600, fontSize: 13 }}
                >
                    <RefreshCw size={15} color="white" />
                    Reînnoire QR
                </button>

                <div style={{ height: 4 }} />
            </div>
        </div>
    );
}
