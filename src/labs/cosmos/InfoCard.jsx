// Right-hand panels: info card for the selected body, intro and the "real scale" explainer.
import React from 'react';
import { ArrowLeft, Lightbulb, Moon, X } from 'lucide-react';
import { ballScale, formatKm, formatMkm } from './bodies';
import { useSay, useTr } from '../../i18n/lang';

// One fact as a compact tile; the card shows them in two columns so it fits a 768 px tall projector screen
function Stat({ label, value, sub, wide }) {
    const tr = useTr();
    return (
        <div className={`cosmos-stat${wide ? ' wide' : ''}`}>
            <div className="cosmos-stat-label">{tr(label)}</div>
            <div className="cosmos-stat-value">{tr(value)}</div>
            {sub && <div className="cosmos-stat-sub">{tr(sub)}</div>}
        </div>
    );
}

function moonsText(b, tr) {
    if (b.moons === 0) return tr('нет');
    if (b.moonNames) return `${b.moons} — ${tr(b.moonNames)}`;
    return String(b.moons);
}

export function InfoCard({ body, onClose, onSelect }) {
    const isPlanet = body.kind === 'planet';
    const tr = useTr();
    const say = useSay();
    return (
        <div className="panel cosmos-card" style={{ '--body-color': body.color }}>
            <div className="cosmos-card-head">
                <div className="cosmos-card-dot" />
                <div>
                    <h2>{tr(body.name)}</h2>
                    <div className="cosmos-card-type">{tr(body.type)}</div>
                </div>
                <button className="btn btn-icon btn-ghost cosmos-card-close" onClick={onClose} aria-label={tr('Закрыть')}><X /></button>
            </div>

            <div className="cosmos-stats">
                <Stat label="Диаметр" value={formatKm(body.diameter)}
                    sub={body.id === 'earth' ? 'экваториальный' : tr('{x} × Земля', { x: body.xEarth })} />
                {isPlanet && <Stat label="От Солнца" value={formatMkm(body.aMkm)} sub={tr('{au} а.е.', { au: body.au })} />}
                {body.kind === 'moon' && <Stat label="От Земли" value={formatKm(body.distKm)} />}
                {body.period && <Stat label={body.kind === 'moon' ? 'Оборот вокруг Земли' : 'Год'} value={body.period} />}
                <Stat label="Сутки" value={body.day} />
                {isPlanet && <Stat label="Спутники" value={moonsText(body, tr)} sub={body.moons > 2 ? 'данные 2025 г.' : null} />}
                <Stat label={isPlanet ? 'Температура (средняя)' : 'Температура'} value={body.temp} />
                {body.extra?.map(([l, v]) => <Stat key={l} label={l} value={v} />)}
                {body.kind !== 'star' && <Stat wide label="Если Солнце — мяч 30 см" value={say(ballScale(body))} />}
            </div>

            <p className="cosmos-fact"><Lightbulb className="ico" aria-hidden="true" /> {tr(body.fact)}</p>

            {body.id === 'earth' && (
                <button className="btn cosmos-card-link" onClick={() => onSelect('moon')}><Moon /> {tr('Луна — спутник Земли')}</button>
            )}
            {body.id === 'moon' && (
                <button className="btn cosmos-card-link" onClick={() => onSelect('earth')}><ArrowLeft /> {tr('Вернуться к Земле')}</button>
            )}
        </div>
    );
}

export function IntroCard({ handPresent }) {
    const tr = useTr();
    return (
        <div className="panel cosmos-card">
            <h2>{tr('Солнечная система')}</h2>
            <p className="cosmos-lead">{tr('Солнце и восемь планет. Положение планет на орбитах — примерно как сегодня.')}</p>
            <ul className="cosmos-hints">
                {handPresent ? (
                    <>
                        <li><b>{tr('Наведите ладонь')}</b> {tr('на планету и задержите — откроется рассказ о ней.')}</li>
                        <li><b>{tr('Сожмите кулак')}</b> {tr('в пустом месте и ведите рукой — поворот камеры.')}</li>
                    </>
                ) : (
                    <>
                        <li><b>{tr('Нажмите')}</b> {tr('на планету или выберите её внизу.')}</li>
                        <li><b>{tr('Тяните мышью')}</b> — {tr('поворот')}, <b>{tr('колесо')}</b> — {tr('приближение')}.</li>
                    </>
                )}
            </ul>
            <p className="cosmos-note">{tr('Размеры планет и расстояния здесь сжаты, иначе всё не поместилось бы на экран. Включите «Реальный масштаб», чтобы увидеть, как на самом деле.')}</p>
        </div>
    );
}

const SCALE_LIST = [
    ['Меркурий', 'крупинка 1 мм в 12 м'],
    ['Земля', 'горошина 2,7 мм в 32 м'],
    ['Луна', 'пылинка 0,7 мм в 8 см от «Земли»'],
    ['Юпитер', 'орех 3 см в 168 м'],
    ['Нептун', 'бусина 1 см почти в километре (970 м)'],
    ['Ближайшая звезда', 'за 8 700 км!'],
];

export function RealScaleCard() {
    const tr = useTr();
    return (
        <div className="panel cosmos-card">
            <h2>{tr('Реальный масштаб')}</h2>
            <p className="cosmos-lead">{tr('Теперь размеры и расстояния показаны в одном масштабе. Планеты превратились в точки: Солнечная система почти пустая!')}</p>
            <div className="panel-title" style={{ marginTop: '0.9rem' }}>{tr('Если Солнце — мяч диаметром 30 см:')}</div>
            <ul className="cosmos-scale-list">
                {SCALE_LIST.map(([name, text]) => <li key={name}><b>{tr(name)}</b> — {tr(text)}</li>)}
            </ul>
        </div>
    );
}
