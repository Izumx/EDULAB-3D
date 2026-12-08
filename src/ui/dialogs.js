// Which app-wide overlay is open: the settings dialog or the hand warm-up. Any screen can open them.
import { useSyncExternalStore } from 'react';

let open = null; // null | 'settings' | 'tutorial'
const subs = new Set();

export function openDialog(name) {
    open = name;
    subs.forEach(fn => fn());
}

export const closeDialog = () => openDialog(null);

export function useDialog() {
    return useSyncExternalStore(fn => { subs.add(fn); return () => subs.delete(fn); }, () => open);
}
