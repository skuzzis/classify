import type { BadgeMeta } from './badges';

type Listener = (badge: BadgeMeta) => void;
const listeners = new Set<Listener>();

export const badgeEvents = {
    emit(badge: BadgeMeta) {
        listeners.forEach(fn => fn(badge));
    },
    subscribe(fn: Listener) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    },
};
