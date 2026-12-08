// Soft interface sounds made with WebAudio (no files to download). Hand clicks have no other feedback
// than the screen, so a quiet "tick" helps the person at the board know the press worked.
// Browsers only allow audio after a real click or key press, so the context is unlocked on the first one.
import { getPrefs } from './prefs';

let ctx = null;

function unlock() {
    try {
        ctx ??= new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
    } catch {
        ctx = null;
    }
}

if (typeof window !== 'undefined') {
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, unlock, { capture: true, passive: true });
}

// one short tone: frequency glide, quick attack, exponential fade
function tone(ctx, { from, to = from, start = 0, dur = 0.12, gain = 0.06, type = 'sine' }) {
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
}

const SOUNDS = {
    click: c => tone(c, { from: 660, to: 990, dur: 0.07, gain: 0.05, type: 'triangle' }),
    grab: c => tone(c, { from: 420, to: 300, dur: 0.08, gain: 0.04, type: 'triangle' }),
    success: c => {
        // a bright major arpeggio: C6 E6 G6 C7
        [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(c, { from: f, start: i * 0.075, dur: 0.22, gain: 0.045 }));
    },
    error: c => tone(c, { from: 330, to: 220, dur: 0.18, gain: 0.04, type: 'triangle' }),
};

/** Play an interface sound: 'click' | 'grab' | 'success' | 'error'. Silent when sound is off. */
export function playSound(kind) {
    if (!getPrefs().sound || !ctx || ctx.state !== 'running') return;
    try {
        SOUNDS[kind]?.(ctx);
    } catch {
        // audio is a nice-to-have
    }
}
