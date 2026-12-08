// Panels of the mitosis view: phase list (left), phase card (right) and the playback bar (bottom).
import React from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { MITOSIS_INFO, PHASES, PHASE_COUNT } from './mitosis';
import { useTr } from '../../i18n/lang';

export function PhaseList({ phase, onPick }) {
    const tr = useTr();
    return (
        <div className="panel bio-list-panel">
            <div className="panel-title">{tr('Фазы митоза')}</div>
            <div className="bio-phases">
                {PHASES.map((p, i) => (
                    <button key={p.id} className={`btn bio-phase${i === phase ? ' active' : ''}${i < phase ? ' done' : ''}`}
                        onClick={() => onPick(i)} aria-pressed={i === phase}>
                        <span className="bio-phase-num">{i === 0 ? '0' : i}</span>
                        <span className="bio-phase-text">
                            <b>{tr(p.name)}</b>
                            <small>{tr(p.sub)}</small>
                        </span>
                    </button>
                ))}
            </div>
            <div className="bio-legend bio-mitosis-legend">
                <span><i style={{ background: '#f43f5e' }} /> {tr('от матери')}</span>
                <span><i style={{ background: '#3b82f6' }} /> {tr('от отца')}</span>
            </div>
        </div>
    );
}

export function PhaseCard({ phase }) {
    const p = PHASES[phase];
    const tr = useTr();
    return (
        <div className="panel bio-card" key={p.id}>
            <div className="bio-card-head">
                <span className="bio-phase-badge">{phase === 0 ? '0' : phase}</span>
                <div>
                    <h2>{tr(p.name)}</h2>
                    <div className="bio-card-kind">{phase === 0 ? tr('перед митозом') : tr('{n}-я фаза митоза', { n: phase })}</div>
                </div>
            </div>
            <p>{tr(p.text)}</p>
            <div className="bio-set">
                <span className="bio-card-label">{tr('Набор хромосом')}</span>
                <b>{p.set}</b>
            </div>
            <div className="bio-fact">
                <div className="bio-card-label">{tr(phase === PHASE_COUNT - 1 ? 'Итог митоза' : 'Модель')}</div>
                <p>{tr(phase === PHASE_COUNT - 1 ? MITOSIS_INFO.text : MITOSIS_INFO.model)}</p>
            </div>
        </div>
    );
}

export function MitosisBar({ t, playing, onPlay, onStep, onScrub, labels, onLabels }) {
    const fill = `${(t / PHASE_COUNT) * 100}%`;
    const tr = useTr();
    return (
        <>
            <button className="btn btn-icon" onClick={() => onStep(-1)} aria-label={tr('Предыдущая фаза')}><SkipBack /></button>
            <button className="btn btn-primary bio-play" onClick={onPlay}>{playing ? <><Pause /> {tr('Пауза')}</> : <><Play /> {tr('Смотреть')}</>}</button>
            <button className="btn btn-icon" onClick={() => onStep(1)} aria-label={tr('Следующая фаза')}><SkipForward /></button>
            <input className="bio-time" type="range" min="0" max={PHASE_COUNT - 0.01} step="0.01" value={t}
                style={{ '--fill': fill }} onChange={e => onScrub(parseFloat(e.target.value))} aria-label={tr('Ход деления')} />
            <button className={`btn${labels ? ' active' : ''}`} aria-pressed={labels} onClick={onLabels}>{tr('Подписи')}</button>
        </>
    );
}
