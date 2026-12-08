import React from 'react';
import { ArrowRight, Atom, ChevronRight, Dumbbell, Globe2, Grab, Hand, History, Lightbulb, Microscope, Pi, Ruler, Settings, Sigma, Telescope, Timer } from 'lucide-react';
import { useHandStatus } from '../hand/handStore';
import { useHandSettings, setHandSettings } from '../hand/settings';
import { Emblem, Logo } from '../ui/Emblem';
import { SUBJECTS, SUBJECT_BY_ID } from '../ui/subjects';
import { LANGS, setLang, useLang, useTr } from '../i18n/lang';
import { openDialog } from '../ui/dialogs';
import { lastLesson } from '../ui/lastLesson';
import { calmMotion, usePrefs } from '../ui/prefs';
import { CameraStatus } from './SettingsDialog';
import './Dashboard.css';

function CameraControl() {
    const tr = useTr();
    const { cameraEnabled } = useHandSettings();
    const { status } = useHandStatus();
    return (
        <div className="camera-control">
            {cameraEnabled && <CameraStatus />}
            {cameraEnabled ? (
                <button className="btn" onClick={() => setHandSettings({ cameraEnabled: false })}>{tr('Выключить камеру')}</button>
            ) : (
                <button className="btn btn-primary btn-glow" onClick={() => setHandSettings({ cameraEnabled: true })}>
                    <Hand aria-hidden="true" className="wave" />{tr('Включить управление руками')}
                </button>
            )}
            <button className={`btn btn-icon top-settings${status === 'error' ? ' has-error' : ''}`} onClick={() => openDialog('settings')}
                title={tr('Настройки')} aria-label={tr('Настройки')}><Settings aria-hidden="true" /></button>
        </div>
    );
}

function greeting() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return 'Доброе утро';
    if (h >= 12 && h < 17) return 'Добрый день';
    if (h >= 17 && h < 23) return 'Добрый вечер';
    return 'Здравствуйте';
}

// Faint outline drawings in the background, like doodles in the margins of an exercise book; they drift slowly
const DOODLES = [
    { Icon: Atom, x: '6%', y: '24%', s: 120, r: -12 },
    { Icon: Sigma, x: '88%', y: '18%', s: 96, r: 10 },
    { Icon: Ruler, x: '92%', y: '74%', s: 110, r: -28 },
    { Icon: Microscope, x: '3%', y: '78%', s: 104, r: 8 },
    { Icon: Globe2, x: '47%', y: '90%', s: 90, r: 0 },
    { Icon: Telescope, x: '70%', y: '6%', s: 86, r: 14 },
    { Icon: Pi, x: '30%', y: '7%', s: 80, r: -8 },
    { Icon: Lightbulb, x: '58%', y: '48%', s: 70, r: 12 },
];

function Backdrop() {
    return (
        <div className="dashboard-bg" aria-hidden="true">
            <span className="aurora a1" />
            <span className="aurora a2" />
            <span className="aurora a3" />
            {DOODLES.map((d, i) => {
                const Doodle = d.Icon;
                return (
                    <span key={i} className="doodle" style={{ left: d.x, top: d.y, '--r': `${d.r}deg`, '--i': i }}>
                        <Doodle style={{ width: d.s, height: d.s }} strokeWidth={1.2} />
                    </span>
                );
            })}
        </div>
    );
}

// РУС / ҚАЗ switch for the whole interface
function LangSwitch() {
    const lang = useLang();
    const tr = useTr();
    return (
        <div className="lang-switch" role="group" aria-label={tr('Язык интерфейса')}>
            {LANGS.map(l => (
                <button key={l.id} className={`btn btn-small${lang === l.id ? ' active' : ''}`} aria-pressed={lang === l.id}
                    onClick={() => setLang(l.id)}>{l.label}</button>
            ))}
        </div>
    );
}

function SubjectCard({ s, i, onOpen }) {
    const tr = useTr();
    return (
        <article className="module-card" style={{ '--accent': s.color, '--i': i }}>
            <button className="module-main" onClick={() => onOpen(s.id)}>
                <span className="module-top">
                    <Emblem id={s.id} size="3.2rem" />
                    <span className="module-grade">{tr(s.grades)}</span>
                </span>
                <span className="module-title">{tr(s.title)}<ArrowRight className="module-go" aria-hidden="true" /></span>
                <span className="module-desc">{tr(s.desc)}</span>
            </button>
            <div className="module-modes">
                {s.modes
                    ? s.modes.map(m => (
                        <button key={m.id} className="module-mode" onClick={() => onOpen(`${s.id}/${m.id}`)}>
                            {tr(m.label)}<ChevronRight aria-hidden="true" />
                        </button>
                    ))
                    : s.tags.map(t => <span key={t} className="module-tag">{tr(t)}</span>)}
            </div>
        </article>
    );
}

// Eighth tile: the three gestures, animated, and the warm-up
function HandCard({ i }) {
    const tr = useTr();
    return (
        <article className="module-card hand-card" style={{ '--accent': 'var(--chem)', '--i': i }}>
            <div className="hand-card-body">
                <div className="hand-card-title"><Hand aria-hidden="true" />{tr('Управление жестами')}</div>
                <ul className="gesture-list">
                    <li><span className="gesture-ico g-palm"><Hand aria-hidden="true" /></span><span><b>{tr('Ладонь')}</b> — {tr('курсор')}</span></li>
                    <li><span className="gesture-ico g-dwell"><Timer aria-hidden="true" /></span><span><b>{tr('Задержка')}</b> — {tr('нажать')}</span></li>
                    <li><span className="gesture-ico g-fist"><Grab aria-hidden="true" /></span><span><b>{tr('Кулак')}</b> — {tr('схватить')}</span></li>
                </ul>
            </div>
            <div className="module-modes">
                <button className="module-mode warmup" onClick={() => openDialog('tutorial')}>
                    <Dumbbell aria-hidden="true" />{tr('Разминка для рук')}<ChevronRight aria-hidden="true" />
                </button>
            </div>
        </article>
    );
}

// "Continue: Chemistry · Reactions" — back to where the last lesson stopped
function ContinueButton({ onOpen }) {
    const tr = useTr();
    const route = lastLesson();
    const [id, modeId] = (route || '').split('/');
    const s = SUBJECT_BY_ID[id];
    if (!s) return null;
    const mode = s.modes?.find(m => m.id === modeId);
    return (
        <button className="continue-btn" style={{ '--accent': s.color }} onClick={() => onOpen(route)}>
            <Emblem id={s.id} size="2.6rem" />
            <span className="continue-text">
                <span className="continue-kicker"><History aria-hidden="true" />{tr('Продолжить урок')}</span>
                <b>{tr(s.title)}{mode && <> · {tr(mode.label)}</>}</b>
            </span>
            <ArrowRight className="continue-go" aria-hidden="true" />
        </button>
    );
}

export const Dashboard = ({ onOpen }) => {
    const tr = useTr();
    usePrefs(); // re-render when "Animations" changes: the logo's electron is an SVG animation, not CSS
    return (
        <div className="dashboard">
            <Backdrop />

            <header className="dashboard-top">
                <div className="brand">
                    <Logo size={50} animated={!calmMotion()} />
                    <div className="brand-text">
                        <span className="brand-name">EduLab <b>3D</b></span>
                        <span className="brand-sub">{tr('Интерактивные 3D-уроки')}</span>
                    </div>
                </div>
                <div className="dashboard-top-actions">
                    <LangSwitch />
                    <CameraControl />
                </div>
            </header>

            <main className="dashboard-main">
                <div className="dashboard-hero">
                    <div className="hero-text">
                        <h1 className="dashboard-heading">{tr(greeting())}! <span>{tr('Какой урок сегодня?')}</span></h1>
                        <p>{tr('Выберите предмет — или сразу тему внутри него.')}</p>
                    </div>
                    <ContinueButton onOpen={onOpen} />
                </div>
                <div className="module-grid">
                    {SUBJECTS.map((s, i) => <SubjectCard key={s.id} s={s} i={i} onOpen={onOpen} />)}
                    <HandCard i={SUBJECTS.length} />
                </div>
            </main>
        </div>
    );
};
