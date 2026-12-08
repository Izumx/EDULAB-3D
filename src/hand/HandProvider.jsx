// App-wide hand control: starts the tracker, draws the cursor, and turns hand gestures into clicks.
//   - Hold the cursor on any button for `dwellMs` -> click (the button fills up, and so does the ring).
//   - Grab (pinch or fist) on a button -> instant click.
//   - Grab on a slider and move -> drags the slider. Grab on a scrollable list and move -> scrolls it.
//   - Magnet: near a button (or in the gap between two) the cursor snaps to the closest one, and it stays
//     on the current button until the hand clearly leaves it, so shaky hands don't flip between neighbours.
//   - 3D objects registered with <HandPointer/> (userData.handTarget) behave like buttons too.
import React, { useEffect, useRef } from 'react';
import { LoaderCircle, TriangleAlert } from 'lucide-react';
import { hand, onHand, useHandStatus, emitHand } from './handStore';
import { startTracker, stopTracker, getVideoStream } from './tracker';
import { useHandSettings, getHandSettings } from './settings';
import { getLang, trFor, useTr } from '../i18n/lang';
import { playSound } from '../ui/sound';
import './hand.css';

const CLICKABLE = 'button:not(:disabled), a[href], [role="button"], [data-hand-click], input[type="range"]';
const RING = 2 * Math.PI * 30;
const UNLOCK_DISTANCE = 60; // px the cursor must move after a click before dwell can click again
const MAGNET_R = 38;        // px around a control where the cursor snaps to it
const STICKY = 16;          // px the cursor may drift outside the current control before letting go
const PULL = 0.38;          // how far the drawn cursor moves toward the centre of a snapped control
const REFRESH_MS = 200;     // how often the list of visible controls is rebuilt
const FOCUS_PAD = 5;        // px between a control and its glowing frame

// distance from a point to a rectangle (0 inside)
function rectDist(r, x, y) {
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    return Math.hypot(dx, dy);
}

// Visible, uncovered controls on screen. A control under a dialog backdrop is skipped, so the
// magnet never pulls the cursor to something that can't be pressed right now.
function collectControls() {
    const list = [];
    const w = window.innerWidth, h = window.innerHeight;
    for (const el of document.querySelectorAll(CLICKABLE)) {
        if (el.closest('[aria-hidden="true"], [inert]')) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4 || r.right < 0 || r.bottom < 0 || r.left > w || r.top > h) continue;
        const cx = Math.min(Math.max((r.left + r.right) / 2, 1), w - 1);
        const cy = Math.min(Math.max((r.top + r.bottom) / 2, 1), h - 1);
        const hit = document.elementFromPoint(cx, cy);
        if (!hit || (hit !== el && !el.contains(hit))) continue;
        list.push({ el, r });
    }
    return list;
}

function directTarget(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return { dom: null, canvas: false, disabled: false };
    return { dom: el.closest(CLICKABLE), canvas: el.tagName === 'CANVAS', disabled: !!el.closest('button:disabled') };
}

const domTarget = el => ({ key: el, el, label: iconLabel(el) });

// icon-only buttons show their name next to the cursor (people can't hover a tooltip with a hand)
function iconLabel(el) {
    if (el.textContent.trim()) return null;
    return el.getAttribute('aria-label') || el.getAttribute('title') || null;
}

function activate(target) {
    if (target.three) target.three.onSelect?.();
    else if (target.el.tagName !== 'INPUT') target.el.click();
    emitHand('click', target);
}

// React tracks input values through a patched setter, so set the native value then fire 'input'.
function setRangeFromX(input, x) {
    const rect = input.getBoundingClientRect();
    const min = Number(input.min || 0), max = Number(input.max || 100), step = Number(input.step || 1);
    const t = Math.min(1, Math.max(0, (x - rect.left) / rect.width));
    const value = Math.round((min + t * (max - min)) / step) * step;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

// nearest ancestor that can scroll vertically (panels, the menu, long lists)
function scrollableAt(x, y) {
    for (let el = document.elementFromPoint(x, y); el && el !== document.body; el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight + 2) {
            const oy = getComputedStyle(el).overflowY;
            if (oy === 'auto' || oy === 'scroll') return el;
        }
    }
    return null;
}

function ripple(x, y) {
    const r = document.createElement('div');
    r.className = 'hand-ripple';
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    document.body.appendChild(r);
    r.addEventListener('animationend', () => r.remove(), { once: true });
    setTimeout(() => r.remove(), 900);
}

function HandCursor() {
    const cursorRef = useRef(null);
    const ringRef = useRef(null);
    const labelRef = useRef(null);
    const focusRef = useRef(null);

    useEffect(() => {
        let raf;
        let hovered = null;      // current target
        let dwellStart = 0;
        // After a click, dwell is locked until the cursor moves away. Otherwise a button that is
        // re-rendered/re-enabled (or a new one appearing in the same spot) would get clicked again.
        let lockedAt = null;
        let dragRange = null;
        let dragScroll = null;   // { el, y0, top0 }
        let controls = [];
        let refreshedAt = 0;
        const drawn = { x: 0, y: 0, init: false };

        const setHovered = (t) => {
            if (hovered?.el) hovered.el.classList.remove('hand-hover');
            hovered = t;
            hand.uiTarget = t?.el ?? null;
            if (t?.el) {
                t.el.classList.add('hand-hover');
                // the frame copies the control's rounded corners
                const r = t.el.getBoundingClientRect();
                const css = getComputedStyle(t.el);
                const raw = css.borderTopLeftRadius;
                const radius = raw.endsWith('%') ? r.height / 2 : parseFloat(raw) || 8;
                focusRef.current.style.borderRadius = `${Math.min(radius, r.height / 2) + FOCUS_PAD}px`;
                focusRef.current.style.setProperty('--accent', css.getPropertyValue('--accent') || '#22d3ee');
            }
            dwellStart = performance.now();
        };

        const fire = (t) => {
            activate(t);
            lockedAt = { x: hand.x, y: hand.y };
            ripple(drawn.x, drawn.y);
            playSound('click');
            cursorRef.current?.classList.add('pulse');
            focusRef.current?.classList.add('pressed');
            setTimeout(() => {
                cursorRef.current?.classList.remove('pulse');
                focusRef.current?.classList.remove('pressed');
            }, 300);
        };

        // which control the hand is on: direct hit, then the current one (sticky), then a 3D object, then the magnet
        const pick = (x, y) => {
            const { dom, canvas, disabled } = directTarget(x, y);
            if (dom) return domTarget(dom);
            if (disabled) return null; // resting on a greyed-out button must not snap to its neighbour
            const { magnet } = getHandSettings();
            if (magnet && hovered?.el?.isConnected && rectDist(hovered.el.getBoundingClientRect(), x, y) <= STICKY) return hovered;
            if (canvas && hand.hover3d) return { key: hand.hover3d.id, three: hand.hover3d, label: hand.hover3d.label };
            if (!magnet) return null;
            let best = null, bestD = MAGNET_R;
            for (const c of controls) {
                if (!c.el.isConnected) continue;
                const d = rectDist(c.r, x, y);
                if (d < bestD) { bestD = d; best = c.el; }
            }
            return best ? domTarget(best) : null;
        };

        const offGrab = onHand('grabstart', () => {
            const t = hovered ?? pick(hand.x, hand.y);
            if (!t) {
                const el = scrollableAt(hand.x, hand.y);
                if (el) {
                    dragScroll = { el, y0: hand.y, top0: el.scrollTop };
                    cursorRef.current?.classList.add('scrolling');
                }
                return;
            }
            if (t.el?.matches('input[type="range"]')) {
                dragRange = t.el;
                return;
            }
            fire(t); // a grab is deliberate, so it clicks even while dwell is locked
        });
        const offRelease = onHand('grabend', () => {
            dragRange = null;
            dragScroll = null;
            cursorRef.current?.classList.remove('scrolling');
        });

        const loop = () => {
            raf = requestAnimationFrame(loop);
            const cursor = cursorRef.current;
            const focus = focusRef.current;
            if (!cursor) return;

            if (!hand.present) {
                cursor.classList.add('hidden');
                focus.classList.remove('on');
                if (hovered) setHovered(null);
                lockedAt = null;
                drawn.init = false;
                return;
            }
            const now = performance.now();
            if (now - refreshedAt > REFRESH_MS) {
                controls = collectControls();
                refreshedAt = now;
            }
            if (lockedAt && Math.hypot(hand.x - lockedAt.x, hand.y - lockedAt.y) > UNLOCK_DISTANCE) {
                lockedAt = null;
                dwellStart = now;
            }
            cursor.classList.remove('hidden');
            cursor.classList.toggle('grabbing', hand.grabbing);

            if (dragRange) setRangeFromX(dragRange, hand.x);
            if (dragScroll) dragScroll.el.scrollTop = dragScroll.top0 - (hand.y - dragScroll.y0) * 1.6;

            const t = (dragRange || dragScroll) ? hovered : pick(hand.x, hand.y);
            if ((t?.key ?? null) !== (hovered?.key ?? null)) setHovered(t);
            cursor.classList.toggle('over-target', !!t);
            labelRef.current.textContent = t?.label ? trFor(getLang(), t.label) : '';

            // the drawn cursor leans toward the centre of the control it is snapped to
            let tx = hand.x, ty = hand.y;
            const rect = t?.el ? t.el.getBoundingClientRect() : null;
            if (rect && getHandSettings().magnet && !dragRange) {
                tx += ((rect.left + rect.right) / 2 - tx) * PULL;
                ty += ((rect.top + rect.bottom) / 2 - ty) * PULL;
            }
            if (!drawn.init) Object.assign(drawn, { x: tx, y: ty, init: true });
            drawn.x += (tx - drawn.x) * 0.55;
            drawn.y += (ty - drawn.y) * 0.55;
            cursor.style.transform = `translate(${drawn.x}px, ${drawn.y}px)`;
            cursor.classList.toggle('label-left', drawn.x > window.innerWidth - 300); // keep the name on screen

            const { dwellMs } = getHandSettings();
            const canDwell = t && dwellMs > 0 && !lockedAt && !hand.grabbing
                && !t.el?.matches('input[type="range"], [data-hand-nodwell]');
            const progress = canDwell ? Math.min(1, (now - dwellStart) / dwellMs) : 0;
            ringRef.current.style.strokeDashoffset = String(RING * (1 - progress));

            // glowing frame that glides from control to control and fills up while dwelling
            if (rect) {
                focus.classList.add('on');
                focus.style.transform = `translate(${rect.left - FOCUS_PAD}px, ${rect.top - FOCUS_PAD}px)`;
                focus.style.width = `${rect.width + FOCUS_PAD * 2}px`;
                focus.style.height = `${rect.height + FOCUS_PAD * 2}px`;
                focus.style.setProperty('--p', progress.toFixed(3));
            } else {
                focus.classList.remove('on');
            }

            if (canDwell && progress >= 1) fire(t);
        };
        raf = requestAnimationFrame(loop);
        return () => {
            cancelAnimationFrame(raf);
            offGrab();
            offRelease();
            if (hovered?.el) hovered.el.classList.remove('hand-hover');
            hand.uiTarget = null;
        };
    }, []);

    return (
        <>
            <div ref={focusRef} className="hand-focus" aria-hidden="true"><span className="hand-focus-fill" /></div>
            <div ref={cursorRef} className="hand-cursor hidden" aria-hidden="true">
                <svg width="72" height="72" viewBox="0 0 72 72">
                    <circle className="hand-cursor-track" cx="36" cy="36" r="30" />
                    <circle ref={ringRef} className="hand-cursor-progress" cx="36" cy="36" r="30"
                        strokeDasharray={RING} strokeDashoffset={RING} />
                </svg>
                <div className="hand-cursor-dot" />
                <div ref={labelRef} className="hand-cursor-label" />
            </div>
        </>
    );
}

const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

function CameraPreview() {
    const tr = useTr();
    const { status, error, present } = useHandStatus();
    const videoRef = useRef(null);
    const canvasRef = useRef(null);

    useEffect(() => {
        if (status !== 'ready' || !videoRef.current) return;
        videoRef.current.srcObject = getVideoStream();
        let raf;
        const draw = () => {
            raf = requestAnimationFrame(draw);
            const c = canvasRef.current;
            if (!c) return;
            const ctx = c.getContext('2d');
            ctx.clearRect(0, 0, c.width, c.height);
            const lm = hand.landmarks;
            if (!lm) return;
            ctx.strokeStyle = hand.grabbing ? '#fbbf24' : '#22d3ee';
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (const [a, b] of BONES) {
                ctx.moveTo((1 - lm[a].x) * c.width, lm[a].y * c.height);
                ctx.lineTo((1 - lm[b].x) * c.width, lm[b].y * c.height);
            }
            ctx.stroke();
        };
        raf = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(raf);
    }, [status]);

    if (status === 'off') return null;

    return (
        <div className={`camera-preview hand-ui ${status}`}>
            {status === 'ready' && (
                <div className="camera-preview-video">
                    <video ref={videoRef} autoPlay muted playsInline />
                    <canvas ref={canvasRef} width={320} height={180} />
                </div>
            )}
            <div className="camera-preview-status">
                {status === 'loading' && <><LoaderCircle className="ico ico-spin" aria-hidden="true" /> {tr('Запускаю камеру…')}</>}
                {status === 'ready' && (present
                    ? <><span className="dot ok" /> {tr('Рука найдена')}</>
                    : <><span className="dot wait" /> {tr('Покажите ладонь камере')}</>)}
                {status === 'error' && <><TriangleAlert className="ico" aria-hidden="true" /> {tr(error)}</>}
            </div>
            {status === 'error' && (
                <button className="btn btn-small" onClick={() => startTracker()}>{tr('Повторить')}</button>
            )}
        </div>
    );
}

export function HandProvider({ children }) {
    const { cameraEnabled, showPreview } = useHandSettings();

    useEffect(() => {
        if (!cameraEnabled) return;
        startTracker();
        return () => stopTracker();
    }, [cameraEnabled]);

    return (
        <>
            {children}
            <HandCursor />
            {cameraEnabled && showPreview && <CameraPreview />}
        </>
    );
}

