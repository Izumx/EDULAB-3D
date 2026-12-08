// Comfort settings for everyone in the room, persisted per browser:
//   text     - 'm' | 'l' | 'xl'    larger rem scale for the back row or weaker eyesight
//   contrast - 'normal' | 'high'   solid panels and brighter text
//   motion   - 'auto' | 'reduce'   'auto' follows the system "reduce motion" setting
//   sound    - true | false        soft click and success sounds
// They are applied as data-attributes on <html>, so plain CSS can react (see styles/global.css).
import { useSyncExternalStore } from 'react';

const KEY = 'edulab_prefs_v1';
const DEFAULTS = { text: 'm', contrast: 'normal', motion: 'auto', sound: true };

function load() {
    try {
        return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
        return { ...DEFAULTS };
    }
}

let current = load();
const subs = new Set();

function apply() {
    const root = document.documentElement;
    root.dataset.text = current.text;
    root.dataset.contrast = current.contrast;
    if (current.motion === 'auto') delete root.dataset.motion;
    else root.dataset.motion = current.motion;
}
apply();

export function getPrefs() {
    return current;
}

export function setPrefs(patch) {
    current = { ...current, ...patch };
    try {
        localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
        // storage blocked: settings just won't persist
    }
    apply();
    subs.forEach(fn => fn());
}

export function usePrefs() {
    return useSyncExternalStore(fn => { subs.add(fn); return () => subs.delete(fn); }, getPrefs);
}

/** True when animations should be kept to a minimum (comfort setting or the system preference). */
export function calmMotion() {
    if (current.motion === 'reduce') return true;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
