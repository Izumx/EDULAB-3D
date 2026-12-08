// Cosmos lab: an interactive solar system for classroom lessons (hand + mouse control).
import React, { useCallback, useRef, useState } from 'react';
import { Lightbulb, Pause, Play } from 'lucide-react';
import { LabShell } from '../../ui/LabShell';
import { useTr } from '../../i18n/lang';
import { LabCanvas } from '../../ui/three';
import { useHandStatus } from '../../hand/handStore';
import SolarScene from './SolarScene';
import MoonScene, { MoonIcon, MoonView } from './MoonScene';
import { MOON_FACTS, MOON_PHASES, SYNODIC, angleOfDay, formatDay, litFraction, phaseDay, phaseIndex } from './moon';
import { InfoCard, IntroCard, RealScaleCard } from './InfoCard';
import { BAR_BODIES, BODY_BY_ID, SPEEDS } from './bodies';
import { textureUrl } from './textures';
import { initialLabMode, rememberLabMode } from '../../ui/labMode';
import './cosmos.css';

const CAMERA = { position: [0, 30, 80], fov: 50, near: 0.05, far: 5000 };

export default function CosmosLab({ onBack }) {
    const tr = useTr();
    const [selectedId, setSelectedId] = useState(null);
    const [flyKey, setFlyKey] = useState(0);
    const [speedIdx, setSpeedIdx] = useState(2);
    const [mode, setModeState] = useState(() => initialLabMode('visual', ['visual', 'real', 'moon']));
    const setMode = m => {
        setModeState(m);
        rememberLabMode(m);
    };
    const realScale = mode === 'real';
    const [moonDay, setMoonDay] = useState(phaseDay(2));
    const [moonGoto, setMoonGoto] = useState({ day: phaseDay(2) });
    const [moonPlaying, setMoonPlaying] = useState(false);
    const moonRef = useRef({ angle: angleOfDay(phaseDay(2)) });
    const moonPhase = phaseIndex(angleOfDay(moonDay));
    const gotoMoonPhase = useCallback(i => {
        setMoonPlaying(false);
        setMoonGoto({ day: phaseDay(i) });
    }, []);
    const { present } = useHandStatus();
    const rig = useRef({ zoomSeq: 0, zoomDir: 0 });
    const hud = useRef({ date: null });

    const select = useCallback(id => {
        setSelectedId(id);
        setFlyKey(n => n + 1);
    }, []);

    const zoom = dir => {
        rig.current.zoomDir = dir;
        rig.current.zoomSeq++;
    };

    const selected = selectedId ? BODY_BY_ID[selectedId] : null;
    const speed = SPEEDS[speedIdx];

    const scaleToggle = (
        <div className="cosmos-seg" role="group" aria-label={tr('Масштаб')}>
            <button className={`btn${mode === 'visual' ? ' active' : ''}`} onClick={() => setMode('visual')}>{tr('Наглядный масштаб')}</button>
            <button className={`btn${mode === 'real' ? ' active' : ''}`} onClick={() => setMode('real')}>{tr('Реальный масштаб')}</button>
            <button className={`btn${mode === 'moon' ? ' active' : ''}`} onClick={() => setMode('moon')}>{tr('Фазы Луны')}</button>
        </div>
    );

    return (
        <LabShell title="Космос" subtitle={mode === 'moon' ? 'Фазы Луны' : 'Солнечная система'} subject="cosmos" onBack={onBack}
            actions={scaleToggle}>
            {mode === 'moon' ? (
                <>
            <LabCanvas camera={CAMERA} lights={false}>
                <MoonScene playing={moonPlaying} goto={moonGoto} onProgress={setMoonDay} onPick={gotoMoonPhase}
                    moonRef={moonRef} phase={moonPhase} showLabels />
            </LabCanvas>

            <aside className="lab-left cosmos-left">
                <div className="panel">
                    <div className="panel-title">{tr('Лунный месяц')}</div>
                    <button className="btn btn-primary moon-play" onClick={() => setMoonPlaying(p => !p)}>
                        {moonPlaying ? <><Pause /> {tr('Пауза')}</> : <><Play /> {tr('Запустить')}</>}
                    </button>
                    <label className="moon-day">
                        <span className="muted">{tr('День месяца')}</span>
                        <b>{formatDay(moonDay)} <small>{tr('из {n}', { n: formatDay(SYNODIC) })}</small></b>
                        <input className="moon-range" type="range" min="0" max={SYNODIC - 0.01} step="0.05" value={moonDay}
                            style={{ '--fill': `${(moonDay / SYNODIC) * 100}%` }}
                            onChange={e => { setMoonPlaying(false); setMoonGoto({ day: parseFloat(e.target.value) }); }} />
                    </label>
                    <div className="moon-lit">
                        <span className="muted">{tr('Освещено диска')}</span>
                        <b>{Math.round(litFraction(angleOfDay(moonDay)) * 100)} %</b>
                    </div>
                    <p className="cosmos-note">{tr('Вид сверху, со стороны Северного полюса. Размеры и расстояния не в масштабе.')}</p>
                </div>
            </aside>

            <aside className="lab-right cosmos-right">
                <div className="panel cosmos-card moon-card" key={moonPhase}>
                    <h2>{tr(MOON_PHASES[moonPhase].name)}</h2>
                    <div className="moon-view-title">{tr('Так Луна видна с Земли')}</div>
                    <MoonView moonRef={moonRef} />
                    <p className="moon-text">{tr(MOON_PHASES[moonPhase].text)}</p>
                    <p className="cosmos-fact"><Lightbulb className="ico" aria-hidden="true" /> {tr(MOON_FACTS[moonPhase % MOON_FACTS.length])}</p>
                </div>
            </aside>

            <nav className="lab-bottom cosmos-bar" aria-label={tr('Фазы Луны')}>
                {MOON_PHASES.map((p, i) => (
                    <button key={p.name} className={`cosmos-planet moon-phase-btn${moonPhase === i ? ' active' : ''}`} onClick={() => gotoMoonPhase(i)}>
                        <MoonIcon index={i} size={44} />
                        <span className="cosmos-planet-name">{tr(p.short)}</span>
                    </button>
                ))}
            </nav>
                </>
            ) : (
                <>
            <LabCanvas camera={CAMERA} lights={false}>
                <SolarScene selectedId={selectedId} flyKey={flyKey} speedDays={speed.days} realScale={realScale}
                    onSelect={select} rig={rig} hud={hud} />
            </LabCanvas>

            <aside className="lab-left cosmos-left">
                <div className="panel">
                    <div className="panel-title">{tr('Движение планет')}</div>
                    <div className="cosmos-speed">
                        {SPEEDS.map((s, i) => (
                            <button key={s.id} className={`btn${i === speedIdx ? ' active' : ''}`} onClick={() => setSpeedIdx(i)}
                                aria-label={s.id === 'pause' ? tr('Пауза') : tr('Скорость {x}', { x: s.label })}>
                                {s.id === 'pause' ? <Pause /> : s.label}
                            </button>
                        ))}
                    </div>
                    <div className="cosmos-speed-info">
                        {speed.days ? tr('1 секунда = {n} земных суток', { n: speed.days }) : tr('Движение остановлено')}
                    </div>
                    <div className="cosmos-date">
                        <span className="muted">{tr('Дата:')}</span> <span ref={el => { hud.current.date = el; }} />
                    </div>
                </div>
                <div className="panel">
                    <div className="panel-title">{tr('Камера')}</div>
                    <div className="cosmos-cam">
                        <button className="btn btn-icon cosmos-zoom" onClick={() => zoom(-1)} aria-label={tr('Отдалить')}>−</button>
                        <button className={`btn${!selectedId ? ' active' : ''}`} onClick={() => select(null)}>{tr('Обзор')}</button>
                        <button className="btn btn-icon cosmos-zoom" onClick={() => zoom(1)} aria-label={tr('Приблизить')}>+</button>
                    </div>
                </div>
                <div className="cosmos-credit">{tr('Текстуры')}: Solar System Scope, CC BY 4.0</div>
            </aside>

            <aside className="lab-right cosmos-right">
                {selected
                    ? <InfoCard key={selected.id} body={selected} onClose={() => select(null)} onSelect={select} />
                    : realScale ? <RealScaleCard /> : <IntroCard handPresent={present} />}
            </aside>

            <nav className="lab-bottom cosmos-bar" aria-label={tr('Планеты')}>
                {BAR_BODIES.map(b => (
                    <button key={b.id} className={`cosmos-planet${selectedId === b.id ? ' active' : ''}`}
                        onClick={() => select(b.id)} style={{ '--body-color': b.color }}>
                        <span className="cosmos-planet-ball" style={{ backgroundImage: `url(${textureUrl(b.texture)})` }} />
                        <span className="cosmos-planet-name">{tr(b.name)}</span>
                    </button>
                ))}
            </nav>
                </>
            )}
        </LabShell>
    );
}
