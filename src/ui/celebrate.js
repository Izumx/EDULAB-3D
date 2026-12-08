// App-wide "well done!" moment: a short confetti burst on one shared canvas plus a success chime.
//   celebrate()                      - burst from the middle of the screen
//   celebrate({ x, y, count })       - burst from a point (e.g. the button that was right)
//   celebrate({ rain: true })        - confetti falling over the whole screen
// With calm motion on, only the sound plays.
import { calmMotion } from './prefs';
import { playSound } from './sound';

const COLORS = ['#22d3ee', '#4ade80', '#fbbf24', '#a78bfa', '#f472b6', '#60a5fa', '#fb923c', '#ffffff'];
const GRAVITY = 540;

let canvas = null;
let parts = [];
let raf = 0;
let last = 0;

function ensureCanvas() {
    if (canvas?.isConnected) return canvas;
    canvas = document.createElement('canvas');
    canvas.className = 'celebrate-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    return canvas;
}

function add(x, y, vx, vy) {
    parts.push({
        x, y, vx, vy,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 12,
        w: 7 + Math.random() * 8,
        h: 4 + Math.random() * 6,
        round: Math.random() < 0.3,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        life: 2 + Math.random() * 1.6,
    });
}

function run() {
    if (raf) return;
    const c = ensureCanvas();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    c.width = window.innerWidth * dpr;
    c.height = window.innerHeight * dpr;
    const g = c.getContext('2d');
    last = performance.now();
    const tick = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, c.width, c.height);
        const h = window.innerHeight;
        parts = parts.filter(p => p.y < h + 40 && (p.life -= dt) > 0);
        for (const p of parts) {
            p.vx *= 1 - 1.3 * dt;
            p.vy = p.vy * (1 - 1.3 * dt) + GRAVITY * dt;
            p.x += (p.vx + Math.sin(p.rot * 2) * 26) * dt;
            p.y += p.vy * dt;
            p.rot += p.vr * dt;
            g.save();
            g.translate(p.x, p.y);
            g.rotate(p.rot);
            g.scale(1, Math.cos(p.rot * 1.7));
            g.globalAlpha = Math.min(1, p.life * 1.8);
            g.fillStyle = p.color;
            if (p.round) {
                g.beginPath();
                g.arc(0, 0, p.h * 0.7, 0, Math.PI * 2);
                g.fill();
            } else {
                g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            }
            g.restore();
        }
        if (parts.length) {
            raf = requestAnimationFrame(tick);
        } else {
            raf = 0;
            g.clearRect(0, 0, c.width, c.height);
        }
    };
    raf = requestAnimationFrame(tick);
}

export function celebrate({ x, y, count = 90, rain = false, sound = true } = {}) {
    if (sound) playSound('success');
    if (calmMotion()) return;
    const w = window.innerWidth, h = window.innerHeight;
    if (rain) {
        for (let i = 0; i < count * 2; i++) {
            add(Math.random() * w, -20 - Math.random() * h * 0.5, (Math.random() - 0.5) * 160, 80 + Math.random() * 160);
        }
    } else {
        const cx = x ?? w / 2, cy = y ?? h * 0.45;
        for (let i = 0; i < count; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.2;
            const speed = 260 + Math.random() * 520;
            add(cx, cy, Math.cos(a) * speed, Math.sin(a) * speed);
        }
    }
    run();
}
