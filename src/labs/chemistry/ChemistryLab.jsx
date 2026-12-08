// Chemistry lab: a molecule constructor. Pick elements, watch the atoms float in the flask, press «Соединить».
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PartyPopper, Target, X } from 'lucide-react';
import { LabShell } from '../../ui/LabShell';
import { useSay, useTr } from '../../i18n/lang';
import { LabCanvas } from '../../ui/three';
import { useHandStatus } from '../../hand/handStore';
import { CATEGORIES, ELEMENTS } from './elements';
import {
    BY_ID, MAX_ATOMS, TASKS, atomTotal, compText, countAtoms, findExact, formatNumber, formulaParts, hillFormula, missingFor, molarMass,
    suggestions,
} from './match';
import ChemScene from './ChemScene';
import ReactionMode from './ReactionMode';
import { initialLabMode, rememberLabMode } from '../../ui/labMode';
import './chemistry.css';
import { celebrate } from '../../ui/celebrate';
import { playSound } from '../../ui/sound';

const CAMERA = { position: [0, 0.4, 12], fov: 45, near: 0.1, far: 120 };
const SYMBOLS = Object.keys(ELEMENTS);

function Formula({ text }) {
    return (
        <>
            {formulaParts(text).map((p, i) => (p.sub ? <sub key={i}>{p.t}</sub> : <span key={i}>{p.t}</span>))}
        </>
    );
}

// Name of the element under the hand cursor: the hand only toggles a class, so watch for it
function useHandHoverSymbol(ref) {
    const [sym, setSym] = useState(null);
    useEffect(() => {
        const root = ref.current;
        if (!root) return undefined;
        const read = () => setSym(root.querySelector('.hand-hover')?.dataset.sym ?? null);
        const obs = new MutationObserver(read);
        obs.observe(root, { attributes: true, attributeFilter: ['class'], subtree: true });
        return () => obs.disconnect();
    }, [ref]);
    return sym;
}

function Palette({ onAdd, picked, disabledHint }) {
    const grid = useRef(null);
    const [mouseSym, setMouseSym] = useState(null);
    const handSym = useHandHoverSymbol(grid);
    const shown = handSym ?? mouseSym ?? picked;
    const el = shown ? ELEMENTS[shown] : null;
    const tr = useTr();

    return (
        <div className="panel chem-palette">
            <div className="panel-title">{tr('Элементы')}</div>
            <div className="chem-grid" ref={grid} onMouseLeave={() => setMouseSym(null)}>
                {SYMBOLS.map(sym => {
                    const e = ELEMENTS[sym];
                    const cat = CATEGORIES[e.cat];
                    return (
                        <button key={sym} className="chem-tile" data-sym={sym} onClick={() => onAdd(sym)} onMouseEnter={() => setMouseSym(sym)}
                            style={{ gridRow: e.row, gridColumn: e.col, '--atom': e.color, '--cat': cat.color }} aria-label={tr('{name}, добавить атом', { name: tr(e.name) })}>
                            <span className="chem-tile-sym">{sym}</span>
                        </button>
                    );
                })}
            </div>
            <div className="chem-element">
                {el ? (
                    <>
                        <div className="chem-element-name"><b>{tr(el.name)}</b> <span className="muted">({shown}), №{el.z}</span></div>
                        <div className="chem-element-meta">
                            Ar = {formatNumber(el.ar)} · {tr(CATEGORIES[el.cat].one)}{el.en ? ` · ${tr('ЭО')} ${formatNumber(el.en, 2)}` : ''}
                        </div>
                    </>
                ) : (
                    <div className="muted">{disabledHint}</div>
                )}
            </div>
            <div className="chem-legend">
                {Object.values(CATEGORIES).map(c => (
                    <span key={c.label} className="chem-legend-item"><i style={{ background: c.color }} />{tr(c.label)}</span>
                ))}
            </div>
        </div>
    );
}

function FlaskCard({ atoms, exact, message }) {
    const comp = countAtoms(atoms.map(a => a.el));
    const entries = Object.entries(comp);
    const tr = useTr();
    const say = useSay();
    return (
        <div className="panel chem-card">
            <div className="panel-title">{tr('В колбе')}{atoms.length ? ` · ${tr('{n} из {max}', { n: atoms.length, max: MAX_ATOMS })}` : ''}</div>
            {atoms.length === 0 ? (
                <p className="chem-empty">{tr('Колба пуста. Нажимайте на элементы слева — атомы появятся в колбе. Потом нажмите «Соединить».')}</p>
            ) : (
                <>
                    <div className="chem-formula"><Formula text={exact ? exact.formula : hillFormula(comp)} /></div>
                    <div className="chem-counts">
                        {entries.map(([el, n]) => (
                            <span key={el} className="chem-count" style={{ '--atom': ELEMENTS[el].color }}>
                                <i />{el} × {n}
                            </span>
                        ))}
                    </div>
                    <p className={`chem-status${exact ? ' ok' : ''}`}>
                        {tr(exact ? 'Из таких атомов можно получить вещество. Нажмите «Соединить»!' : 'Соберите набор атомов и нажмите «Соединить».')}
                    </p>
                </>
            )}
            {message && <p className="chem-message">{say(message)}</p>}
        </div>
    );
}

function HintCard({ items, empty, onAdd, onClose }) {
    const tr = useTr();
    return (
        <div className="panel chem-card chem-hints">
            <div className="chem-card-top">
                <div className="panel-title">{tr(empty ? 'Попробуйте собрать' : 'Что можно получить')}</div>
                <button className="btn btn-icon chem-close" onClick={onClose} aria-label={tr('Закрыть подсказку')}><X /></button>
            </div>
            {items.length === 0 && <p className="muted">{tr('Подходящих веществ нет. Уберите последний атом или очистите колбу.')}</p>}
            {items.map(({ mol, add, exact }) => (
                <div key={mol.id} className="chem-hint">
                    <div className="chem-hint-main">
                        <div className="chem-hint-name"><b><Formula text={mol.formula} /></b> — {tr(mol.name).toLowerCase()}</div>
                        <div className="chem-hint-need">
                            {exact ? tr('Все атомы на месте!') : add ? (empty ? compText(mol.comp) : tr('не хватает: {list}', { list: compText(add) })) : tr('состав: {list}', { list: compText(mol.comp) })}
                        </div>
                    </div>
                    {add && !exact && <button className="btn btn-small" onClick={() => onAdd(add)}>{tr('Добавить')}</button>}
                </div>
            ))}
        </div>
    );
}

// «Задание» mode: the teacher gets a substance by name; «Подсказка» reveals the formula and the missing atoms
function TaskCard({ task, solved, comp, onAdd, onNext, onEnd }) {
    const need = task.revealed ? missingFor(task.mol.comp, comp) : null;
    const tr = useTr();
    return (
        <div className="panel chem-card chem-task">
            <div className="chem-card-top">
                <div className="panel-title"><Target className="ico" aria-hidden="true" />{tr('Задание')}</div>
                <span className="chip">{tr('Решено: {n}', { n: solved })}</span>
            </div>
            <div className="chem-task-name">{tr('Соберите:')} <b>{tr(task.mol.name).toLowerCase()}</b></div>
            {task.revealed && (
                <div className="chem-task-hint">
                    <span className="chem-task-formula"><Formula text={task.mol.formula} /></span>
                    <span className="muted">
                        {need === null ? tr('в колбе есть лишние атомы') : atomTotal(need) ? tr('не хватает: {list}', { list: compText(need) }) : tr('все атомы на месте!')}
                    </span>
                    {need && atomTotal(need) > 0 && <button className="btn btn-small" onClick={() => onAdd(need)}>{tr('Добавить')}</button>}
                </div>
            )}
            <div className="chem-task-actions">
                <button className="btn btn-small" onClick={onNext}>{tr('Другое задание')}</button>
                <button className="btn btn-small btn-ghost" onClick={onEnd}>{tr('Завершить')}</button>
            </div>
        </div>
    );
}

function MoleculeCard({ mol, onClose }) {
    const mass = molarMass(mol.comp);
    const ionic = mol.bond === 'ионная';
    const tr = useTr();
    const rows = [
        ['Связь', mol.bond],
        ['Геометрия', mol.shape],
    ];
    return (
        <div className="panel chem-card chem-mol" key={mol.id}>
            <div className="chem-card-top">
                <div className="chem-mol-formula"><Formula text={mol.formula} /></div>
                <button className="btn btn-icon chem-close" onClick={onClose} aria-label={tr('Закрыть')}><X /></button>
            </div>
            <h2>{tr(mol.name)}</h2>
            {mol.alt && <div className="muted chem-alt">{tr(mol.alt)}</div>}
            <div className="chem-tags">
                <span className="chip">{tr(mol.cls)}</span>
                <span className={`chip${ionic ? ' chem-ionic' : ''}`}>{tr('{lattice} решётка', { lattice: tr(mol.lattice) })}</span>
                <span className="chip chem-mass" title={tr('Молярная масса')}>M = {formatNumber(mass)} {tr('г/моль')}</span>
            </div>
            <dl className="chem-rows">
                {rows.map(([k, v]) => (
                    <div key={k} className="chem-row"><dt>{tr(k)}</dt><dd>{tr(v)}</dd></div>
                ))}
                {mol.ions && <div className="chem-row"><dt>{tr('Ионы')}</dt><dd>{tr(mol.ions)}</dd></div>}
            </dl>
            {mol.note && <p className="chem-note">{tr(mol.note)}</p>}
            <ul className="chem-facts">
                {mol.facts.map(f => <li key={f}>{tr(f)}</li>)}
            </ul>
        </div>
    );
}

export default function ChemistryLab({ onBack }) {
    const tr = useTr();
    const say = useSay();
    const [atoms, setAtoms] = useState([]);
    const [mol, setMol] = useState(null);
    const [formKey, setFormKey] = useState(0);
    const [shakeKey, setShakeKey] = useState(0);
    const [picked, setPicked] = useState(null);
    const [labels, setLabels] = useState(true);
    const [mode, setModeState] = useState(() => initialLabMode('build', ['build', 'react']));
    const setMode = m => {
        setModeState(m);
        rememberLabMode(m);
    };
    const [hints, setHints] = useState(false);
    const [message, setMessage] = useState(null); // [text, vars], translated when shown
    const [task, setTask] = useState(null); // { mol, revealed, done }
    const [solved, setSolved] = useState(0);
    const [toast, setToast] = useState(null); // { text: [text, vars], ok, formula }
    const idRef = useRef(1);
    const zoom = useRef(1);
    const { present } = useHandStatus();

    const comp = useMemo(() => countAtoms(atoms.map(a => a.el)), [atoms]);
    const exact = useMemo(() => (atoms.length ? findExact(comp) : null), [atoms.length, comp]);
    const hintItems = useMemo(() => (hints ? suggestions(comp) : []), [hints, comp]);

    // Adding an atom after a molecule was formed starts a fresh flask
    const addAtoms = useCallback((symbols, base) => {
        const list = base ?? [];
        const room = MAX_ATOMS - list.length;
        if (room <= 0) {
            setMessage(['Колба полна: не больше {n} атомов.', { n: MAX_ATOMS }]);
            return;
        }
        const fresh = symbols.slice(0, room).map(el => ({ id: `a${idRef.current++}`, el }));
        setAtoms([...list, ...fresh]);
        setMessage(symbols.length > room ? ['В колбу поместилось только {n} атомов.', { n: room }] : null);
    }, []);

    const addOne = useCallback(el => {
        setPicked(el);
        if (mol) {
            setMol(null);
            addAtoms([el], []);
        } else {
            addAtoms([el], atoms);
        }
    }, [addAtoms, atoms, mol]);

    const addMissing = useCallback(add => {
        const symbols = Object.entries(add).flatMap(([el, n]) => Array(n).fill(el));
        if (mol) setMol(null);
        addAtoms(symbols, mol ? [] : atoms);
    }, [addAtoms, atoms, mol]);

    const clear = () => {
        setAtoms([]);
        setMol(null);
        setHints(false);
        setMessage(null);
        zoom.current = 1;
    };

    const undo = () => {
        setAtoms(list => list.slice(0, -1));
        setMessage(null);
    };

    const connect = () => {
        if (!exact) {
            setShakeKey(k => k + 1);
            playSound('error');
            setMessage([atoms.length < 2 ? 'Нужно хотя бы два атома.' : 'Из этих атомов вещество из каталога не получается. Нажмите «Подсказка».']);
            return;
        }
        setMol(exact);
        if (!task || task.done) playSound('success');
        setFormKey(k => k + 1);
        setHints(false);
        setMessage(null);
        if (task && !task.done) {
            if (exact === task.mol) {
                setSolved(n => n + 1);
                setTask(t => ({ ...t, done: true }));
                setToast({ ok: true, text: ['Верно! {name} — ', { name: exact.name }], formula: exact.formula });
                celebrate();
            } else {
                playSound('error');
                setToast({ ok: false, text: ['Получилось другое вещество: {gotLow}. А нужно: {needLow}', { gotLow: exact.name, needLow: task.mol.name }] });
            }
        }
    };

    useEffect(() => {
        if (!toast) return undefined;
        const t = setTimeout(() => setToast(null), 4500);
        return () => clearTimeout(t);
    }, [toast]);

    const nextTask = () => {
        const pool = TASKS.filter(id => id !== task?.mol.id);
        setTask({ mol: BY_ID.get(pool[Math.floor(Math.random() * pool.length)]), revealed: false, done: false });
        setAtoms([]);
        setMol(null);
        setHints(false);
        setMessage(null);
        setToast(null);
    };

    const toggleHint = () => {
        if (task) setTask(t => ({ ...t, revealed: !t.revealed }));
        else setHints(v => !v);
    };

    const zoomBy = k => {
        zoom.current = Math.max(0.55, Math.min(1.6, zoom.current * k));
    };

    const formed = !!mol;
    const total = atomTotal(comp);

    const modeSwitch = (
        <div className="chem-seg" role="group" aria-label={tr('Режим')}>
            <button className={`btn${mode === 'build' ? ' active' : ''}`} onClick={() => { setMode('build'); zoom.current = 1; }}>{tr('Конструктор')}</button>
            <button className={`btn${mode === 'react' ? ' active' : ''}`} onClick={() => { setMode('react'); zoom.current = 1; }}>{tr('Реакции')}</button>
        </div>
    );

    if (mode === 'react') {
        return (
            <LabShell title="Химия" subtitle="Химические реакции" subject="chemistry" onBack={onBack}
                actions={(
                    <div className="chem-view">
                        {modeSwitch}
                        <button className={`btn${labels ? ' active' : ''}`} aria-pressed={labels} onClick={() => setLabels(v => !v)}>{tr('Подписи')}</button>
                    </div>
                )}>
                <ReactionMode labels={labels} zoom={zoom} />
            </LabShell>
        );
    }

    const viewControls = (
        <div className="chem-view">
            {modeSwitch}
            <button className={`btn${task ? ' active' : ''}`} onClick={nextTask}><Target /> {tr('Задание')}</button>
            <button className={`btn${labels ? ' active' : ''}`} aria-pressed={labels} onClick={() => setLabels(v => !v)}>{tr('Подписи')}</button>
            <button className="btn btn-icon chem-zoom" onClick={() => zoomBy(1.18)} aria-label={tr('Отдалить')}>−</button>
            <button className="btn btn-icon chem-zoom" onClick={() => zoomBy(0.85)} aria-label={tr('Приблизить')}>+</button>
        </div>
    );

    return (
        <LabShell title="Химия" subtitle="Конструктор молекул" subject="chemistry" onBack={onBack} actions={viewControls}>
            <LabCanvas camera={CAMERA}>
                <ChemScene atoms={atoms} mol={mol} formKey={formKey} labels={labels} picked={picked} onPick={setPicked} zoom={zoom} shakeKey={shakeKey} />
            </LabCanvas>

            <aside className="lab-left chem-left">
                <Palette onAdd={addOne} picked={picked}
                    disabledHint={tr(present ? 'Задержите руку на элементе — атом появится в колбе.' : 'Нажмите на элемент — атом появится в колбе.')} />
            </aside>

            <aside className="lab-right chem-right">
                {formed
                    ? <MoleculeCard mol={mol} onClose={() => setMol(null)} />
                    : (
                        <>
                            {task && (
                                <TaskCard task={task} solved={solved} comp={comp} onAdd={addMissing} onNext={nextTask}
                                    onEnd={() => setTask(null)} />
                            )}
                            <FlaskCard atoms={atoms} exact={exact} message={message} />
                            {hints && !task && <HintCard items={hintItems} empty={total === 0} onAdd={addMissing} onClose={() => setHints(false)} />}
                        </>
                    )}
            </aside>

            {toast && (
                <div className={`lab-toast chem-toast${toast.ok ? ' ok' : ''}`} role="status">
                    {toast.ok && <PartyPopper aria-hidden="true" />}{say(toast.text)}{toast.formula && <Formula text={toast.formula} />}
                </div>
            )}

            <nav className="lab-bottom chem-bar" aria-label={tr('Действия')}>
                {formed ? (
                    <>
                        <button className="btn" onClick={() => setMol(null)}>{tr('Разобрать на атомы')}</button>
                        {task
                            ? <button className="btn btn-primary chem-main" onClick={task.done ? nextTask : () => setMol(null)}>
                                {task.done ? <><Target /> {tr('Следующее задание')}</> : tr('Попробовать ещё')}
                            </button>
                            : <button className="btn btn-primary chem-main" onClick={clear}>{tr('Новая колба')}</button>}
                    </>
                ) : (
                    <>
                        <button className="btn" onClick={undo} disabled={atoms.length === 0}>{tr('Убрать последний')}</button>
                        <button className="btn" onClick={clear} disabled={atoms.length === 0}>{tr('Очистить')}</button>
                        <button className="btn btn-primary chem-main" onClick={connect} disabled={atoms.length === 0}>{tr('Соединить')}</button>
                        <button className={`btn${(task ? task.revealed : hints) ? ' active' : ''}`} aria-pressed={task ? task.revealed : hints} onClick={toggleHint}>{tr('Подсказка')}</button>
                    </>
                )}
            </nav>
        </LabShell>
    );
}

