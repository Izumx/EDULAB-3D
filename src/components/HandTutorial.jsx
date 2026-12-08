// "Hand warm-up": a one-minute interactive lesson in hand control, in three steps:
//   1. show a palm to the camera  2. hold the cursor on three targets  3. make a fist (or pinch).
// Opens by itself the first time the camera finds a hand, and from the menu or the settings any time.
import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Grab, Hand, Target, Timer, X } from 'lucide-react';
import { onHand, useHandStatus } from '../hand/handStore';
import { setHandSettings, useHandSettings } from '../hand/settings';
import { useTr } from '../i18n/lang';
import { celebrate } from '../ui/celebrate';
import { closeDialog, openDialog, useDialog } from '../ui/dialogs';
import './HandTutorial.css';

const DONE_KEY = 'edulab_hand_tutorial_done_v1';
const TARGETS = [{ x: 18, y: 72 }, { x: 82, y: 64 }, { x: 50, y: 84 }]; // % of the screen, clear of the instruction card
const STEPS = ['palm', 'dwell', 'grab'];

function markDone() {
    try {
        localStorage.setItem(DONE_KEY, '1');
    } catch {
        // storage blocked: the warm-up may offer itself again
    }
}

function wasDone() {
    try {
        return localStorage.getItem(DONE_KEY) === '1';
    } catch {
        return true;
    }
}

function StepDots({ step }) {
    return (
        <ol className="tut-dots" aria-hidden="true">
            {STEPS.map((s, i) => <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>{i < step ? <Check /> : i + 1}</li>)}
        </ol>
    );
}

function Tutorial() {
    const tr = useTr();
    const { cameraEnabled } = useHandSettings();
    const { status, present } = useHandStatus();
    const [step, setStep] = useState(0);   // 0 palm, 1 dwell, 2 grab, 3 done
    const [hits, setHits] = useState(0);
    const targetRef = useRef(null);

    // step 1 completes after the hand has stayed in view for a moment
    useEffect(() => {
        if (step !== 0 || !present) return;
        const t = setTimeout(() => setStep(1), 900);
        return () => clearTimeout(t);
    }, [step, present]);

    // step 3 completes on the first grab
    useEffect(() => {
        if (step !== 2) return;
        return onHand('grabstart', () => setStep(3));
    }, [step]);

    useEffect(() => {
        if (step !== 3) return;
        markDone();
        celebrate({ rain: true, count: 110 });
    }, [step]);

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') closeDialog(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const hitTarget = () => {
        const r = targetRef.current?.getBoundingClientRect();
        if (r) celebrate({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: 40 });
        if (hits + 1 >= TARGETS.length) setStep(2);
        else setHits(hits + 1);
    };

    const needCamera = !cameraEnabled || status === 'error';
    const pos = TARGETS[hits];

    return (
        <div className="tut-backdrop hand-ui" role="dialog" aria-modal="true" aria-label={tr('Разминка для рук')}>
            <div className="tut-card panel" key={step}>
                <button className="btn btn-icon tut-close" onClick={closeDialog} aria-label={tr('Закрыть')}><X aria-hidden="true" /></button>
                <div className="tut-kicker">{tr('Разминка для рук')}</div>
                {step < 3 && <StepDots step={step} />}

                {step === 0 && (
                    <>
                        <div className="tut-art palm"><Hand aria-hidden="true" /></div>
                        <h2>{tr('Покажите ладонь камере')}</h2>
                        <p>{tr('Встаньте в 1–3 метрах от камеры и поднимите открытую ладонь. На экране появится курсор.')}</p>
                        {needCamera
                            ? <button className="btn btn-primary" onClick={() => setHandSettings({ cameraEnabled: true })}><Hand aria-hidden="true" />{tr('Включить камеру')}</button>
                            : <p className="tut-wait"><span className="tut-wait-dot" />{tr(status === 'loading' ? 'Запускаю камеру…' : 'Жду ладонь…')}</p>}
                    </>
                )}
                {step === 1 && (
                    <>
                        <div className="tut-art"><Timer aria-hidden="true" /></div>
                        <h2>{tr('Наведите курсор на цель и подержите')}</h2>
                        <p>{tr('Кольцо вокруг курсора заполнится — и кнопка нажмётся. Курсор сам притягивается к кнопкам.')}</p>
                        <p className="tut-count">{tr('Цель {n} из {total}', { n: hits + 1, total: TARGETS.length })}</p>
                    </>
                )}
                {step === 2 && (
                    <>
                        <div className="tut-art fist"><Grab aria-hidden="true" /></div>
                        <h2>{tr('Сожмите кулак или сведите пальцы')}</h2>
                        <p>{tr('Так можно сразу нажать кнопку, схватить и повернуть 3D-модель или прокрутить список.')}</p>
                    </>
                )}
                {step === 3 && (
                    <>
                        <div className="tut-art win"><Check aria-hidden="true" /></div>
                        <h2>{tr('Отлично! Вы управляете руками')}</h2>
                        <p>{tr('Ладонь — курсор, задержка — нажать, кулак — схватить. Настройки — под значком шестерёнки.')}</p>
                        <button className="btn btn-primary tut-finish" onClick={closeDialog}>{tr('Начать урок')}<ArrowRight aria-hidden="true" /></button>
                    </>
                )}

                {step < 3 && (
                    <button className="btn btn-small btn-ghost tut-skip" onClick={() => setStep(step + 1)}>
                        {tr('Пропустить шаг')}<ArrowRight aria-hidden="true" />
                    </button>
                )}
            </div>

            {step === 1 && (
                <button ref={targetRef} key={hits} className="tut-target" style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    onClick={hitTarget} aria-label={tr('Цель {n} из {total}', { n: hits + 1, total: TARGETS.length })}>
                    <Target aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

export function HandTutorial() {
    const open = useDialog() === 'tutorial';
    const { status } = useHandStatus();
    const offered = useRef(false);

    // first time the camera starts on this computer: offer the warm-up once
    useEffect(() => {
        if (status !== 'ready' || offered.current) return;
        offered.current = true;
        if (!wasDone()) {
            markDone(); // offered once per computer; it stays available from the menu and the settings
            openDialog('tutorial');
        }
    }, [status]);

    return open ? <Tutorial /> : null;
}
