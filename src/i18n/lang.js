// Interface language: Russian (default) or Kazakh. Strings stay written in Russian in the code;
// tr('Меню') looks the phrase up in the Kazakh dictionary when Kazakh is on, and falls back to Russian.
import { useCallback, useSyncExternalStore } from 'react';
import { KK } from './kk';

const KEY = 'edulab_lang_v1';
export const LANGS = [
    { id: 'ru', label: 'РУС' },
    { id: 'kk', label: 'ҚАЗ' },
];

function load() {
    try {
        return localStorage.getItem(KEY) === 'kk' ? 'kk' : 'ru';
    } catch {
        return 'ru';
    }
}

let lang = load();
const listeners = new Set();
if (typeof document !== 'undefined') document.documentElement.lang = lang;

export const getLang = () => lang;

export function setLang(next) {
    if (next === lang) return;
    lang = next;
    try { localStorage.setItem(KEY, next); } catch { /* private mode: keep it for this visit only */ }
    document.documentElement.lang = next;
    listeners.forEach(l => l());
}

const subscribe = l => {
    listeners.add(l);
    return () => listeners.delete(l);
};

export const useLang = () => useSyncExternalStore(subscribe, getLang);

function lookup(l, ru) {
    if (l !== 'kk' || typeof ru !== 'string') return ru;
    if (KK[ru]) return KK[ru];
    // "Known phrase: details" keeps the details as they are (error messages)
    const cut = ru.indexOf(': ');
    return cut > 0 && KK[ru.slice(0, cut)] ? `${KK[ru.slice(0, cut)]}${ru.slice(cut)}` : ru;
}

// Translate one phrase for a language. {name} placeholders are filled from vars after the lookup:
// trFor('kk', 'Решено: {n}', { n: 3 })
export function trFor(l, ru, vars) {
    const text = lookup(l, ru);
    return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : text;
}

// In components: const tr = useTr(); tr('Меню'), tr('Решено: {n}', { n })
export function useTr() {
    const l = useLang();
    return useCallback((ru, vars) => trFor(l, ru, vars), [l]);
}

// Messages kept in state as [text, vars] are translated when shown, so they follow a language switch.
// String vars are translated too; a var whose name ends in "Low" is also lowercased (a name inside a sentence).
export function useSay() {
    const tr = useTr();
    return useCallback(msg => {
        if (!msg) return null;
        const [text, vars = {}] = Array.isArray(msg) ? msg : [msg];
        const done = {};
        for (const [k, v] of Object.entries(vars)) {
            const t = typeof v === 'string' ? tr(v) : v;
            done[k] = k.endsWith('Low') && typeof t === 'string' ? t.toLowerCase() : t;
        }
        return tr(text, done);
    }, [tr]);
}
