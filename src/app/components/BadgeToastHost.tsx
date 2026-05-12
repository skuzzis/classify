import { useState, useEffect, useRef } from 'react';
import { badgeEvents } from '../lib/badgeEvents';
import type { BadgeMeta } from '../lib/badges';

interface ToastEntry {
    id: number;
    badge: BadgeMeta;
    phase: 'enter' | 'idle' | 'exit';
}

let _id = 0;

export function BadgeToastHost() {
    const [toasts, setToasts] = useState<ToastEntry[]>([]);
    const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

    useEffect(() => {
        return badgeEvents.subscribe((badge) => {
            const id = ++_id;
            setToasts(prev => [...prev, { id, badge, phase: 'enter' }]);

            // enter → idle after 50 ms (CSS transition kicks in)
            const t1 = setTimeout(() => {
                setToasts(prev => prev.map(t => t.id === id ? { ...t, phase: 'idle' } : t));
            }, 50);

            // idle → exit after 3.5 s
            const t2 = setTimeout(() => {
                setToasts(prev => prev.map(t => t.id === id ? { ...t, phase: 'exit' } : t));
                // remove after exit animation (400 ms)
                const t3 = setTimeout(() => {
                    setToasts(prev => prev.filter(t => t.id !== id));
                    timers.current.delete(id);
                }, 400);
                timers.current.set(id + 10000, t3);
            }, 3500);

            timers.current.set(id, t1);
            timers.current.set(id + 5000, t2);
        });
    }, []);

    // clear timers on unmount
    useEffect(() => {
        return () => {
            timers.current.forEach(t => clearTimeout(t));
        };
    }, []);

    if (toasts.length === 0) return null;

    return (
        <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            pointerEvents: 'none',
            zIndex: 9999,
        }}>
            {toasts.map(({ id, badge, phase }) => (
                <BadgeToast key={id} badge={badge} phase={phase} />
            ))}
        </div>
    );
}

function BadgeToast({ badge, phase }: { badge: BadgeMeta; phase: 'enter' | 'idle' | 'exit' }) {
    const visible = phase === 'idle';
    const gone = phase === 'exit';

    return (
        <div style={{
            position: 'absolute',
            top: 64,
            left: '50%',
            transform: `translateX(-50%) translateY(${visible ? 0 : gone ? -8 : -24}px)`,
            opacity: visible ? 1 : 0,
            transition: 'transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.35s ease',
            pointerEvents: 'none',
        }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                background: 'white',
                borderRadius: 20,
                padding: '10px 18px 10px 12px',
                boxShadow: '0 8px 32px rgba(0,0,0,0.18), 0 2px 8px rgba(0,0,0,0.08)',
                minWidth: 220,
                maxWidth: 300,
                border: `1.5px solid ${badge.bg}`,
                position: 'relative',
                overflow: 'hidden',
            }}>
                {/* glow accent bar */}
                <div style={{
                    position: 'absolute',
                    left: 0, top: 0, bottom: 0,
                    width: 4,
                    background: badge.color,
                    borderRadius: '20px 0 0 20px',
                }} />

                {/* badge icon */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    background: badge.bg,
                    flexShrink: 0,
                    fontSize: 22,
                }}>
                    {badge.emoji}
                </div>

                <div style={{ minWidth: 0 }}>
                    <p style={{
                        margin: 0,
                        fontSize: 10,
                        fontWeight: 600,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: badge.color,
                    }}>
                        Badge deblocat!
                    </p>
                    <p style={{
                        margin: '1px 0 0',
                        fontSize: 13,
                        fontWeight: 700,
                        color: '#1E1B4B',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                    }}>
                        {badge.label}
                    </p>
                    <p style={{
                        margin: '1px 0 0',
                        fontSize: 10,
                        color: '#9CA3AF',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                    }}>
                        {badge.description}
                    </p>
                </div>
            </div>
        </div>
    );
}
